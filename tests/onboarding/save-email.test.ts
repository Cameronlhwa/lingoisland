import {test, mock} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {POST} from "../../app/api/onboarding/save-email/route";
const request=(body:unknown={email:" Learner@Example.com ",topic:"hold_plan: family"},origin="http://localhost:3002")=>new Request("http://localhost:3002/api/onboarding/save-email",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)});
type Capture={email:string;topic:string|null;captured_at:string};
function backend({missing=false,fail=false,publicBucket=false,duplicate=false,createRace=false}:{missing?:boolean;fail?:boolean;publicBucket?:boolean;duplicate?:boolean;createRace?:boolean}={}){
 const rows:Capture[]=[],objects=new Map<string,Capture>();let bucketExists=false,creates=0,uploads=0;
 const stub=mock.method(globalThis,"fetch",async(input:unknown,init?:RequestInit)=>{
  const url=String(input),method=init?.method??"GET";
  if(url.includes("/rest/v1/onboarding_email_captures")){
   const value=JSON.parse(String(init?.body));
   if(missing)return Response.json({code:"PGRST205",message:"Missing table"},{status:404});
   if(fail)return Response.json({code:"42501",message:"Permission denied"},{status:403});
   if(duplicate)return Response.json({code:"23505",message:"Duplicate email"},{status:409});
   rows.push(value);return new Response(null,{status:201});
  }
  if(url.endsWith("/storage/v1/bucket/onboarding-email-captures"))return bucketExists?Response.json({id:"onboarding-email-captures",name:"onboarding-email-captures",public:publicBucket}):Response.json({statusCode:"404",error:"not_found",message:"Bucket not found"},{status:404});
  if(url.endsWith("/storage/v1/bucket")&&method==="POST"){
   assert.equal(JSON.parse(String(init?.body)).public,false);creates++;bucketExists=true;
   return createRace?Response.json({statusCode:"409",error:"Duplicate",message:"Bucket already exists"},{status:409}):Response.json({name:"onboarding-email-captures"});
  }
  if(url.includes("/storage/v1/object/onboarding-email-captures/")){
   uploads++;const path=url.split("/object/onboarding-email-captures/")[1];
   assert.match(path,/^[a-f0-9]{64}\.json$/);assert.ok(!url.includes("@"));
   objects.set(path,JSON.parse(String(init?.body)));return Response.json({Key:path});
  }
  throw Error(`Unexpected backend operation: ${method} ${new URL(url).pathname}`);
 });
 return {rows,objects,restore:()=>stub.mock.restore(),get creates(){return creates;},get uploads(){return uploads;}};
}
async function configured(fn:()=>Promise<void>){
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL="https://email-test.supabase.co";process.env.SUPABASE_SERVICE_ROLE_KEY="test-service-key";
 try{await fn();}finally{if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;}
}
test("email capture rejects invalid input and cross-origin requests before storage",async()=>{
 const stub=mock.method(globalThis,"fetch",async()=>{throw Error("Must not access storage");});
 try{
  for(const body of [null,{},[],{email:"invalid"},{email:"x".repeat(255)+"@example.com"}])assert.equal((await POST(request(body))).status,400);
  assert.equal((await POST(request({},"https://foreign.example"))).status,403);
  assert.equal((await POST(new Request("http://localhost:3002/api/onboarding/save-email",{method:"POST",headers:{origin:"http://localhost:3002","content-type":"application/json"},body:"{"}))).status,400);
  assert.equal((await POST(request({email:"a@example.com",topic:"x".repeat(5000)}))).status,413);
  assert.equal(stub.mock.callCount(),0);
 }finally{stub.mock.restore();}
});
test("success means the normalized email and plan topic were inserted",()=>configured(async()=>{
 const db=backend();try{
  const response=await POST(request());assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});
  assert.equal(db.rows.length,1);assert.equal(db.rows[0].email,"learner@example.com");assert.equal(db.rows[0].topic,"hold_plan: family");assert.ok(Number.isFinite(Date.parse(db.rows[0].captured_at)));assert.equal(db.uploads,0);
 }finally{db.restore();}
}));
test("missing table saves durable private objects and repeated submissions use the same key",()=>configured(async()=>{
 const db=backend({missing:true});try{
  for(const topic of ["first plan","updated plan"]){const response=await POST(request({email:"LEARNER@example.com",topic}));assert.equal(response.status,200);}
  const key=createHash("sha256").update("learner@example.com").digest("hex")+".json";
  assert.equal(db.objects.size,1);assert.equal(db.objects.get(key)!.email,"learner@example.com");assert.equal(db.objects.get(key)!.topic,"updated plan");assert.equal(db.creates,1);assert.equal(db.uploads,2);
 }finally{db.restore();}
}));
test("concurrent private-bucket creation is safe",()=>configured(async()=>{
 const db=backend({missing:true,createRace:true});try{assert.equal((await POST(request())).status,200);assert.equal(db.objects.size,1);}finally{db.restore();}
}));
test("existing table emails are idempotent without creating fallback files",()=>configured(async()=>{
 const db=backend({duplicate:true});try{assert.equal((await POST(request())).status,200);assert.equal(db.creates,0);assert.equal(db.uploads,0);}finally{db.restore();}
}));
test("permission errors, public buckets and unavailable storage never return success",()=>configured(async()=>{
 for(const options of [{fail:true},{missing:true,publicBucket:true}]){
  const db=backend(options);try{const response=await POST(request());assert.equal(response.status,503);assert.ok((await response.json()).error);assert.equal(db.objects.size,0);}finally{db.restore();}
 }
 const stub=mock.method(globalThis,"fetch",async()=>{throw Error("offline");});
 try{assert.equal((await POST(request())).status,503);}finally{stub.mock.restore();}
}));
test("missing server credentials returns a retryable error",()=>configured(async()=>{
 delete process.env.SUPABASE_SERVICE_ROLE_KEY;assert.equal((await POST(request())).status,503);
}));
