const DEFAULTS = {
  packages: {
    basic: { name: "Basic Cleaning", rates: { residential: 0.8, office: 0.65 }, minimum: 150, enabled: true, subscription: true },
    deep: { name: "Deep Cleaning", rates: { residential: 1.0, office: 1.0 }, minimum: 300, enabled: true, subscription: true },
    post_renovation: { name: "Post Renovation", rates: { residential: 1.4, office: 1.4 }, minimum: 500, enabled: true, subscription: false }
  },
  rates: { residential: 0.8, office: 0.65 },
  minimum: 150,
  addons: [
    { id: "sofa", name: "Sofa deep clean", price: 120, prices: { basic: 120 } },
    { id: "mattress", name: "Mattress cleaning", price: 90, prices: { basic: 90 } },
    { id: "fridge", name: "Inside refrigerator", price: 45, prices: { basic: 45 } },
    { id: "oven", name: "Oven deep clean", price: 65, prices: { basic: 65 } },
    { id: "windows", name: "Interior window cleaning", price: 80, prices: { basic: 80 } },
    { id: "carpet", name: "Carpet extraction", price: 100, prices: { basic: 100 } }
  ]
};
function packageConfig(cfg, packageId) {
 const p=cfg.packages?.[packageId];
 if(p)return p;
 if(packageId==="basic")return {name:"Basic Cleaning",rates:cfg.rates||DEFAULTS.rates,minimum:cfg.minimum||0,enabled:true,subscription:true};
 return null;
}
function addonPrice(addon, packageId) {
 const value=addon.prices?.[packageId];
 return Number.isFinite(Number(value))?Number(value):(packageId==="basic"?Number(addon.price||0):0);
}
const json = (data, status=200) => new Response(JSON.stringify(data), { status, headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" } });
const corsHeaders = { "access-control-allow-origin":"*", "access-control-allow-methods":"GET,POST,OPTIONS", "access-control-allow-headers":"content-type,authorization" };
function serviceDescription(service,packageId,sqft,addonIds,addons,notes,frequency){
 const type=service==="residential"?"Residential":"Office";
 const packageName=({basic:"Basic Cleaning",deep:"Deep Cleaning",post_renovation:"Post Renovation"})[packageId]||"Cleaning";
 const scope=service==="residential"?["Dust and wipe accessible surfaces and furniture","Clean floors in agreed rooms and accessible areas","Clean kitchen worktops, sink and exterior surfaces","Clean bathroom fixtures, sinks, toilets and shower surfaces","Remove general rubbish from accessible bins"]:["Dust and wipe desks, worktops and accessible furniture","Clean floors in agreed office areas","Clean meeting rooms and shared spaces","Clean pantry worktops, sink and exterior surfaces","Clean washroom fixtures and accessible surfaces"];
 const selected=(addonIds||[]).map(id=>{const a=(addons||[]).find(x=>x.id===id);return a?a.name:id});
 const lines=[packageName+" · "+type+" · "+Number(sqft).toLocaleString("en-MY")+" sqft",...scope];
 if(selected.length)lines.push("Additional services: "+selected.join(", "));
 if(frequency)lines.push("Recurring schedule: "+frequency);
 if(notes&&String(notes).trim())lines.push("Customer instructions: "+String(notes).trim().slice(0,500));
 return lines.join("\n");
}
function validEmail(s){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s||""); }
function money(n){ return Math.round((Number(n)+Number.EPSILON)*100)/100; }
async function getConfig(env){
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key='pricing'").first();
  if (!row) return DEFAULTS;
  try {
    const saved = JSON.parse(row.value);
    const packages = { ...DEFAULTS.packages, ...(saved.packages || {}) };
    // Promote the original zero-rate placeholders to the approved launch rates.
    for (const id of ["deep", "post_renovation"]) {
      const fallback = DEFAULTS.packages[id];
      const current = packages[id] || fallback;
      const rates = current.rates || {};
      if (Number(rates.residential || 0) <= 0 && Number(rates.office || 0) <= 0) {
        packages[id] = { ...fallback, ...current, rates: { residential: Number(rates.residential || 0) > 0 ? rates.residential : fallback.rates.residential, office: Number(rates.office || 0) > 0 ? rates.office : fallback.rates.office }, minimum: Number(current.minimum || 0) > 0 ? current.minimum : fallback.minimum, enabled: true };
      }
    }
    return { ...DEFAULTS, ...saved, packages };
  } catch { return DEFAULTS; }
}
async function md5(text){
  // MD5 implementation for ToyyibPay's documented callback signature.
  const bytes = new TextEncoder().encode(text), words=[];
  for(let i=0;i<bytes.length;i++) words[i>>2]=(words[i>>2]||0)|(bytes[i]<<(i%4*8));
  words[bytes.length>>2]=(words[bytes.length>>2]||0)|(0x80<<(bytes.length%4*8));
  const bitLen=bytes.length*8, block=((bytes.length+8>>>6)+1)*16;
  words[block-2]=bitLen>>>0; words[block-1]=Math.floor(bitLen/4294967296);
  let a0=0x67452301|0,b0=0xefcdab89|0,c0=0x98badcfe|0,d0=0x10325476|0;
  const shifts=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K=Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*4294967296)|0);
  for(let off=0;off<block;off+=16){let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){let F,g;if(i<16){F=(B&C)|(~B&D);g=i}else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16}else if(i<48){F=B^C^D;g=(3*i+5)%16}else{F=C^(B|~D);g=(7*i)%16}
      const x=(A+F+K[i]+(words[off+g]||0))|0, rot=shifts[i];A=D;D=C;C=B;B=(B+((x<<rot)|(x>>>(32-rot))))|0;
    }a0=(a0+A)|0;b0=(b0+B)|0;c0=(c0+C)|0;d0=(d0+D)|0;
  }
  return [a0,b0,c0,d0].map(n=>[0,1,2,3].map(i=>((n>>>(i*8))&255).toString(16).padStart(2,"0")).join("")).join("");
}
async function createBill(env, booking, origin){
  if(!env.TOYYIBPAY_SECRET_KEY || !env.TOYYIBPAY_CATEGORY_CODE) throw new Error("Full payment is not configured yet. Please contact Binasari Empire.");
  const amount=Math.round(Number(booking.total)*100);
  if(!Number.isSafeInteger(amount)||amount<100)throw new Error("Payment amount must be at least RM1.00.");
  const cleanName=String(booking.name||"Customer").replace(/[^A-Za-z0-9 ]/g," ").replace(/\s+/g," ").trim().slice(0,100)||"Customer";
  let phone=String(booking.phone||"").replace(/\D/g,"");
  if(phone.startsWith("60"))phone="0"+phone.slice(2);
  if(!/^0\d{8,10}$/.test(phone))throw new Error("Please enter a valid Malaysian phone number, for example 0123456789.");
  const form=new URLSearchParams({
    userSecretKey:String(env.TOYYIBPAY_SECRET_KEY).trim(),
    categoryCode:String(env.TOYYIBPAY_CATEGORY_CODE).trim(),
    billName:"Binasari Empire Payment",
    billDescription:("Cleaning booking "+String(booking.id).replace(/[^A-Za-z0-9_]/g,"_")).slice(0,100),
    billPriceSetting:"1", billPayorInfo:"1", billAmount:String(amount),
    billReturnUrl:(env.PUBLIC_URL||origin)+"/?payment=success",
    billCallbackUrl:(env.PUBLIC_URL||origin)+"/api/payments/toyyibpay/callback",
    billExternalReferenceNo:String(booking.id),
    billTo:cleanName,
    billEmail:String(booking.email||"").trim(),
    billPhone:phone,
    billPaymentChannel:"0",
    billExpiryDays:"1"
  });
  const response=await fetch("https://toyyibpay.com/index.php/api/createBill",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form.toString()});
  const raw=(await response.text()).trim();
  let result;
  try{result=JSON.parse(raw)}catch{
    const code=raw.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,180);
    if(code.includes("KEY-DID-NOT-EXIST"))throw new Error("ToyyibPay rejected the Secret Key. Check that the live Secret Key belongs to the active account.");
    if(code.includes("CATEGORY-NOT-MATCH"))throw new Error("ToyyibPay Category Code does not match this account's Secret Key.");
    if(code.includes("CATEGORY-IS-INACTIVE"))throw new Error("The ToyyibPay payment category is inactive. Activate it in ToyyibPay.");
    if(code.includes("BILL-INFO-NOT-EXIST"))throw new Error("ToyyibPay requires customer name, email and phone. Please check the details.");
    if(code.includes("INVALID-EMAIL-FORMAT"))throw new Error("ToyyibPay rejected the customer email address.");
    if(code.includes("[FALSE]")||code==="FALSE")throw new Error("ToyyibPay could not create the payment bill. Please retry or contact ToyyibPay support.");
    throw new Error("ToyyibPay did not return a valid bill code. Gateway response: "+(code||"empty response"));
  }
  if(!response.ok)throw new Error("ToyyibPay request failed (HTTP "+response.status+").");
  if(result&& !Array.isArray(result) && result.status==="error")throw new Error("ToyyibPay: "+String(result.msg||"Unable to create payment bill."));
  if(!Array.isArray(result)||!result[0]?.BillCode)throw new Error("ToyyibPay returned an unexpected response. Please check the payment account and category settings.");
  return "https://toyyibpay.com/"+result[0].BillCode;
}

function paypalBase(env){return env.PAYPAL_MODE==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";}
function paypalAssertion(env){
 if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_SELLER_PAYER_ID)throw new Error("PayPal partner onboarding details are missing.");
 const enc=v=>btoa(unescape(encodeURIComponent(JSON.stringify(v)))).replace(/=+$/,"");
 return enc({alg:"none"})+"."+enc({iss:env.PAYPAL_CLIENT_ID,payer_id:env.PAYPAL_SELLER_PAYER_ID})+".";
}
async function paypalToken(env){
 if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET)throw new Error("PayPal recurring payments are not configured yet.");
 const auth=btoa(env.PAYPAL_CLIENT_ID+":"+env.PAYPAL_CLIENT_SECRET);
 const r=await fetch(paypalBase(env)+"/v1/oauth2/token",{method:"POST",headers:{authorization:"Basic "+auth,"content-type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"});
 const d=await r.json();if(!r.ok||!d.access_token)throw new Error("Unable to authenticate with PayPal.");return d.access_token;
}
async function paypalRequest(env,token,path,body,requestId){
 const headers={authorization:"Bearer "+token,"content-type":"application/json","paypal-request-id":requestId};
 if(env.PAYPAL_BN_CODE)headers["paypal-partner-attribution-id"]=env.PAYPAL_BN_CODE;
 if(env.PAYPAL_SELLER_PAYER_ID)headers["paypal-auth-assertion"]=paypalAssertion(env);
 const r=await fetch(paypalBase(env)+path,{method:"POST",headers,body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw new Error(d.message||d.details?.[0]?.description||"PayPal request failed.");return d;
}
async function createPaypalSubscription(env,record,origin){
 const token=await paypalToken(env);
 let product=await env.DB.prepare("SELECT value FROM settings WHERE key='paypal_product_id'").first();
 let productId=product?.value;
 if(!productId){
  const p=await paypalRequest(env,token,"/v1/catalogs/products",{name:"Binasari Empire Cleaning Subscription",description:"Recurring residential and office cleaning services",type:"SERVICE",home_url:env.PUBLIC_URL||origin},"BE-PRODUCT-"+crypto.randomUUID());
  productId=p.id;
  await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('paypal_product_id',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(productId).run();
 }
 const frequency={interval_unit:"MONTH",interval_count:1};
 const plan=await paypalRequest(env,token,"/v1/billing/plans",{product_id:productId,name:"Cleaning plan RM"+Number(record.monthly_amount).toFixed(2)+" monthly",description:record.package+" "+record.service+" cleaning · "+record.frequency+" visits",billing_cycles:[{frequency,tenure_type:"REGULAR",sequence:1,total_cycles:0,pricing_scheme:{fixed_price:{value:Number(record.monthly_amount).toFixed(2),currency_code:"MYR"}}}],payment_preferences:{auto_bill_outstanding:true,setup_fee_failure_action:"CONTINUE",payment_failure_threshold:2}},"BE-PLAN-"+crypto.randomUUID());
 await paypalRequest(env,token,"/v1/billing/plans/"+plan.id+"/activate",{},"BE-ACTIVATE-"+crypto.randomUUID());
 const sub=await paypalRequest(env,token,"/v1/billing/subscriptions",{plan_id:plan.id,subscriber:{name:{given_name:String(record.customer_name).split(" ")[0].slice(0,100)},email_address:record.email},start_time:record.start_date>new Date().toISOString().slice(0,10)?new Date(record.start_date+"T00:00:00.000Z").toISOString():undefined,application_context:{brand_name:"Binasari Empire",locale:"en-MY",user_action:"SUBSCRIBE_NOW",shipping_preference:"NO_SHIPPING",payment_method:{payer_selected:"PAYPAL",payee_preferred:"IMMEDIATE_PAYMENT_REQUIRED"},return_url:(env.PUBLIC_URL||origin)+"/?subscription=approved",cancel_url:(env.PUBLIC_URL||origin)+"/?subscription=cancelled"}},"BE-SUB-"+record.id);
 const approval=sub.links?.find(x=>x.rel==="approve")?.href;
 if(!sub.id||!approval)throw new Error("PayPal did not return an approval link.");
 await env.DB.prepare("UPDATE subscriptions SET paypal_subscription_id=?,paypal_plan_id=?,paypal_approval_url=?,paypal_status=?,payment_provider='paypal',status='pending_paypal_approval' WHERE id=?").bind(sub.id,plan.id,approval,sub.status||"APPROVAL_PENDING",record.id).run();
 return {subscriptionId:record.id,paymentUrl:approval,monthlyAmount:record.monthly_amount,currency:"MYR"};
}
async function verifyPaypalWebhook(env,headers,event){
 const token=await paypalToken(env);
 const r=await fetch(paypalBase(env)+"/v1/notifications/verify-webhook-signature",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({auth_algo:headers.get("paypal-auth-algo"),cert_url:headers.get("paypal-cert-url"),transmission_id:headers.get("paypal-transmission-id"),transmission_sig:headers.get("paypal-transmission-sig"),transmission_time:headers.get("paypal-transmission-time"),webhook_id:env.PAYPAL_WEBHOOK_ID,webhook_event:event})});
 const d=await r.json();return r.ok&&d.verification_status==="SUCCESS";
}

export default {
 async fetch(request,env){
  const url=new URL(request.url), path=url.pathname;
  if(request.method==="OPTIONS") return new Response(null,{headers:corsHeaders});
  try{
   if(path==="/api/config" && request.method==="GET"){const cfg=await getConfig(env);return json(cfg);}
   if(path==="/api/availability" && request.method==="GET"){
    const date=String(url.searchParams.get("date")||""),slot=String(url.searchParams.get("slot")||"");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!["09:00-12:00","13:00-16:00","16:00-19:00"].includes(slot))return json({error:"Choose a valid date and time slot."},400);
    const occupied=await env.DB.prepare("SELECT COUNT(*) AS count FROM bookings WHERE service_date=? AND time_slot=? AND (status='confirmed' OR (status='pending_payment' AND datetime(created_at,'+15 minutes')>datetime('now')))").bind(date,slot).first();
    return json({date,slot,available:Number(occupied?.count||0)<2,bookedTeams:Number(occupied?.count||0),capacity:2,remainingTeams:Math.max(0,2-Number(occupied?.count||0))});
   }
   if(path==="/api/bookings" && request.method==="POST"){
    const p=await request.json();
    const required=["service","sqft","date","slot","address","name","phone","email"];
    if(required.some(k=>!p[k]) || !["residential","office"].includes(p.service) || !validEmail(p.email)) return json({error:"Please complete all required fields with valid details."},400);
    const sqft=Number(p.sqft);if(!Number.isFinite(sqft)||sqft<100||sqft>100000)return json({error:"Area must be between 100 and 100,000 sqft."},400);
    const date=new Date(p.date+"T00:00:00Z");if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==p.date||p.date<=new Date().toISOString().slice(0,10))return json({error:"Choose a future service date."},400);
    const cfg=await getConfig(env), packageId=String(p.package||"basic"), pkg=packageConfig(cfg,packageId);
    if(!pkg||pkg.enabled===false)return json({error:"This cleaning package is not available for online booking yet."},400);
    const rate=Number(pkg.rates?.[p.service]||0), minimum=Number(pkg.minimum||0);
    if(rate<=0||minimum<=0)return json({error:"Pricing for this package has not been configured yet. Please contact Binasari Empire."},503);
    const availableAddons=cfg.addons.filter(a=>addonPrice(a,packageId)>0), allowed=new Set(availableAddons.map(a=>a.id)), ids=Array.isArray(p.addons)?[...new Set(p.addons)].filter(id=>allowed.has(id)):[];
    const base=money(Math.max(minimum,sqft*rate));
    const extras=money(ids.reduce((s,id)=>s+addonPrice(cfg.addons.find(a=>a.id===id),packageId),0));
    const total=money(base+extras), deposit=total;
    const description=serviceDescription(p.service,packageId,sqft,ids,cfg.addons,p.notes,"");
    if(total<=0)return json({error:"Pricing is not configured. Please contact the cleaning team."},503);
    const id="BE-"+crypto.randomUUID().slice(0,8).toUpperCase();
    const inserted=await env.DB.prepare("INSERT INTO bookings (id,service,package,sqft,addons_json,base_amount,addon_amount,total_amount,deposit_amount,balance_amount,service_date,time_slot,address,customer_name,phone,email,notes,service_description,status,deposit_status,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM bookings WHERE service_date=? AND time_slot=? AND (status='confirmed' OR (status='pending_payment' AND datetime(created_at,'+15 minutes')>datetime('now')))) < 2")
    .bind(id,p.service,packageId,sqft,JSON.stringify(ids),base,extras,total,deposit,0,p.date,p.slot,String(p.address).slice(0,250),String(p.name).slice(0,100),String(p.phone).slice(0,25),String(p.email).slice(0,120),String(p.notes||"").slice(0,500),description,"pending_payment","unpaid",new Date().toISOString(),p.date,p.slot).run();
    if(Number(inserted.meta?.changes||0)!==1)return json({error:"Both cleaning teams are already booked for this time slot. Please choose another date or time."},409);
    try{
      const paymentUrl=await createBill(env,{id,name:p.name,email:p.email,phone:p.phone,total},url.origin);
      await env.DB.prepare("UPDATE bookings SET payment_url=? WHERE id=?").bind(paymentUrl,id).run();
      return json({bookingId:id,paymentUrl,total,amountDue:total});
    }catch(e){await env.DB.prepare("UPDATE bookings SET status='payment_setup_error' WHERE id=?").bind(id).run();return json({error:e.message,bookingId:id},503)}
   }
   if(path==="/api/payments/toyyibpay/callback" && request.method==="POST"){
    const p=await request.formData(), status=String(p.get("status")||""), order=String(p.get("order_id")||""), ref=String(p.get("refno")||""), received=String(p.get("hash")||"");
    const expected=await md5(String(env.TOYYIBPAY_SECRET_KEY||"")+status+order+ref+"ok");
    if(!env.TOYYIBPAY_SECRET_KEY || !received || expected.toLowerCase()!==received.toLowerCase())return new Response("Invalid callback signature",{status:401});
    const isBalance=false, bookingId=order;
    const booking=await env.DB.prepare("SELECT id,total_amount,deposit_amount,balance_amount,payment_url,balance_payment_url,status FROM bookings WHERE id=?").bind(bookingId).first();if(!booking)return new Response("Booking not found",{status:404});
    if(status==="1"){
      
      const billCode=String(p.get("billcode")||"");
      const savedCode=String((isBalance?booking.balance_payment_url:booking.payment_url)||"").split("/").pop();
      if(!billCode || billCode!==savedCode)return new Response("Bill code mismatch",{status:400});
      const verifyForm=new URLSearchParams({userSecretKey:env.TOYYIBPAY_SECRET_KEY,billCode,billpaymentStatus:"1"});
      const verifyResponse=await fetch("https://toyyibpay.com/index.php/api/getBillTransactions",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:verifyForm});
      const verifyRaw=await verifyResponse.text();let transactions;try{transactions=JSON.parse(verifyRaw)}catch{return new Response("Unable to verify transaction",{status:502})}
      const expectedAmount=booking.total_amount;
      const verified=Array.isArray(transactions)&&transactions.some(t=>t.billExternalReferenceNo===order&&t.billpaymentStatus==="1"&&Math.abs(Number(t.billpaymentAmount)-Number(expectedAmount))<0.005);
      if(!verifyResponse.ok||!verified)return new Response("Payment transaction does not match booking",{status:400});
      
      else await env.DB.prepare("UPDATE bookings SET deposit_status='paid',status='confirmed',payment_reference=?,paid_at=? WHERE id=?").bind(ref,new Date().toISOString(),bookingId).run();
    }else if(status==="3" && !isBalance)await env.DB.prepare("UPDATE bookings SET deposit_status='failed',status='payment_failed',payment_reference=? WHERE id=?").bind(ref,bookingId).run();
    return new Response("OK");
   }


   if(path==="/api/payments/paypal/webhook" && request.method==="POST"){
    if(!env.PAYPAL_WEBHOOK_ID)return new Response("Webhook not configured",{status:503});
    const event=await request.json();
    if(!await verifyPaypalWebhook(env,request.headers,event))return new Response("Invalid PayPal webhook signature",{status:401});
    const resource=event.resource||{},paypalId=String(resource.id||resource.billing_agreement_id||"");
    if(event.event_type==="BILLING.SUBSCRIPTION.ACTIVATED"){
     await env.DB.prepare("UPDATE subscriptions SET status='active',paypal_status='ACTIVE',activated_at=? WHERE paypal_subscription_id=?").bind(new Date().toISOString(),paypalId).run();
    }else if(event.event_type==="BILLING.SUBSCRIPTION.CANCELLED"){
     await env.DB.prepare("UPDATE subscriptions SET status='cancelled',paypal_status='CANCELLED' WHERE paypal_subscription_id=?").bind(paypalId).run();
    }else if(event.event_type==="BILLING.SUBSCRIPTION.SUSPENDED"||event.event_type==="BILLING.SUBSCRIPTION.PAYMENT.FAILED"){
     await env.DB.prepare("UPDATE subscriptions SET status='payment_issue',paypal_status=? WHERE paypal_subscription_id=?").bind(event.event_type,paypalId).run();
    }else if(event.event_type==="PAYMENT.SALE.COMPLETED"){
     const sid=String(resource.billing_agreement_id||resource.id||"");
     await env.DB.prepare("UPDATE subscriptions SET last_payment_at=?,last_payment_amount=? WHERE paypal_subscription_id=?").bind(new Date().toISOString(),Number(resource.amount?.total||resource.amount?.value||0),sid).run();
    }
    return new Response("OK");
   }
   if(path==="/api/subscriptions" && request.method==="POST"){
    const p=await request.json();
    const required=["service","sqft","frequency","startDate","slot","address","name","phone","email"];
    if(required.some(k=>!p[k]) || !["residential","office"].includes(p.service) || !["basic","deep"].includes(String(p.package||"basic")) || !["weekly","fortnightly","monthly"].includes(p.frequency) || !validEmail(p.email)) return json({error:"Please complete all required subscription details."},400);
    const sqft=Number(p.sqft);if(!Number.isFinite(sqft)||sqft<100||sqft>100000)return json({error:"Area must be between 100 and 100,000 sqft."},400);
    const start=new Date(p.startDate+"T00:00:00Z");if(Number.isNaN(start.getTime())||start.toISOString().slice(0,10)!==p.startDate||p.startDate<new Date().toISOString().slice(0,10))return json({error:"Choose a valid future start date."},400);
    const cfg=await getConfig(env), packageId=String(p.package||"basic"), pkg=packageConfig(cfg,packageId);
    if(!pkg||pkg.enabled===false||pkg.subscription===false)return json({error:"Subscription is not available for this package."},400);
    const rate=Number(pkg.rates?.[p.service]||0), visit=money(Math.max(Number(pkg.minimum||0),sqft*rate));
    if(visit<=0)return json({error:"Pricing is not configured."},503);
    const visits={weekly:4,fortnightly:2,monthly:1}[p.frequency], original=money(visit*visits), discounted=money(original*0.9), discountedVisit=money(visit*0.9);
    const description=serviceDescription(p.service,packageId,sqft,[],[],p.notes,p.frequency);
    const id="BES-"+crypto.randomUUID().slice(0,8).toUpperCase();
    await env.DB.prepare("INSERT INTO subscriptions (id,service,package,sqft,frequency,visits_per_month,rate_per_sqft,original_visit_amount,discounted_visit_amount,original_monthly_amount,discount_percent,monthly_amount,customer_name,phone,email,address,preferred_slot,start_date,notes,service_description,status,payment_provider,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id,p.service,packageId,sqft,p.frequency,visits,rate,visit,discountedVisit,original,10,discounted,String(p.name).slice(0,100),String(p.phone).slice(0,25),String(p.email).slice(0,120),String(p.address).slice(0,250),String(p.slot).slice(0,30),p.startDate,String(p.notes||"").slice(0,500),description,"awaiting_payment","not_configured",new Date().toISOString()).run();
    const record={id,package:packageId,service:p.service,frequency:p.frequency,monthly_amount:discounted,customer_name:String(p.name).slice(0,100),email:String(p.email).slice(0,120)};
    if(env.PAYPAL_CLIENT_ID&&env.PAYPAL_CLIENT_SECRET&&env.PAYPAL_BN_CODE&&env.PAYPAL_SELLER_PAYER_ID){
     try{const payment=await createPaypalSubscription(env,record,url.origin);return json({...payment,status:"pending_paypal_approval",visitsPerMonth:visits,discountPercent:10},201)}
     catch(e){await env.DB.prepare("UPDATE subscriptions SET status='payment_setup_error' WHERE id=?").bind(id).run();return json({error:e.message,subscriptionId:id},503)}
    }
    return json({subscriptionId:id,status:"awaiting_payment",paymentConfigured:false,visitsPerMonth:visits,originalMonthlyAmount:original,discountPercent:10,monthlyAmount:discounted,discountedVisitAmount:discountedVisit},201);
   }
   if(path==="/api/admin/subscriptions" && request.method==="GET"){
    if(!env.ADMIN_TOKEN || request.headers.get("authorization")!=="Bearer "+env.ADMIN_TOKEN)return json({error:"Unauthorized"},401);
    const {results}=await env.DB.prepare("SELECT * FROM subscriptions ORDER BY created_at DESC LIMIT 200").all();return json({subscriptions:results});
   }
   if(path==="/api/admin/bookings" && request.method==="GET"){
    if(!env.ADMIN_TOKEN || request.headers.get("authorization")!=="Bearer "+env.ADMIN_TOKEN)return json({error:"Unauthorized"},401);
    const {results}=await env.DB.prepare("SELECT * FROM bookings ORDER BY created_at DESC LIMIT 200").all();return json({bookings:results});
   }
   if(path==="/api/admin/complete" && request.method==="POST"){
    if(!env.ADMIN_TOKEN || request.headers.get("authorization")!=="Bearer "+env.ADMIN_TOKEN)return json({error:"Unauthorized"},401);
    const {bookingId}=await request.json();
    const booking=await env.DB.prepare("SELECT * FROM bookings WHERE id=?").bind(bookingId).first();
    if(!booking || booking.deposit_status!=="paid")return json({error:"Full payment is required before completion."},400);
    await env.DB.prepare("UPDATE bookings SET status='completed',completed_at=? WHERE id=?").bind(new Date().toISOString(),bookingId).run();
    return json({success:true,fullyPaid:true});
   }
   if(path==="/api/admin/pricing" && request.method==="POST"){
    if(!env.ADMIN_TOKEN || request.headers.get("authorization")!=="Bearer "+env.ADMIN_TOKEN)return json({error:"Unauthorized"},401);
    const cfg=await request.json();
    if(!cfg.packages||!["basic","deep","post_renovation"].every(k=>cfg.packages[k]&&cfg.packages[k].rates)||!Array.isArray(cfg.addons))return json({error:"Invalid package or add-on pricing settings"},400);
    for(const key of ["basic","deep","post_renovation"]){const p=cfg.packages[key];for(const type of ["residential","office"]){if(!Number.isFinite(Number(p.rates[type]))||Number(p.rates[type])<0)return json({error:"Package rates must be zero or positive"},400)}if(!Number.isFinite(Number(p.minimum))||Number(p.minimum)<0)return json({error:"Minimum charges must be zero or positive"},400)}
    for(const a of cfg.addons){if(!a.id||!a.name||!a.prices||Object.values(a.prices).some(v=>!Number.isFinite(Number(v))||Number(v)<0))return json({error:"Each add-on needs valid package-specific MYR prices"},400)}
    await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('pricing',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(cfg)).run();return json({success:true});
   }
   if(!path.startsWith("/api/") && env.ASSETS) return env.ASSETS.fetch(request);
   return json({error:"Not found"},404);
  }catch(e){return json({error:"Server error",detail:env.ENVIRONMENT==="development"?String(e):undefined},500)}
 }
};