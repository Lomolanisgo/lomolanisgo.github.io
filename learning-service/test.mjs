import assert from "node:assert/strict";
const origin="http://127.0.0.1:8894";
async function login(email){
 let cookie="",scope="";
 async function call(path,body,status=200){
 const r=await fetch(origin+path,{method:body?"POST":"GET",headers:{origin,cookie,"X-Study":scope},redirect:"manual",body});
 assert.equal(r.status,status);
 if(r.headers.has("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];
 return r;
 }
 await call("/login",new URLSearchParams({email,password:"test"}),303);
 if(!cookie)return null;
 scope=(await(await call("/api/user")).json()).scope;
 return async (changes={},lang="dutch",status=200)=>{
 const r=await call("/api/"+lang,JSON.stringify(changes),status);
 if(r.ok)return (await r.json()).records;
 };
}
assert.equal(await login("unknown@example.org"),null);
const first=await login("a@example.org"),second=await login("a@example.org"),other=await login("b@example.org");
const id="NL-0123456789abcdef";
const entry={updatedAt:new Date().toISOString(),status:"mastered",favorite:true};
await first({[id]:entry});
assert.deepEqual((await second())[id],entry);
assert.deepEqual((await second({[id]:{...entry,status:"new",updatedAt:"2025-01-01"}}))[id],entry);
assert.deepEqual(await other(),{});
assert.deepEqual(await first({},"korean"),{});
await first({[id]:entry},"korean",400);
console.log("Login, account isolation, language isolation and conflict resolution passed");
