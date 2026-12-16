export interface Env {
  EDGEVAULT_DB: D1Database;
  EDGEVAULT_KV: KVNamespace;
  SETUP_TOKEN?: string;
  SESSION_TTL_SECONDS?: string;
  CORS_ORIGIN?: string;
  B2_ENDPOINT?: string;
  B2_REGION?: string;
  B2_BUCKET?: string;
  B2_KEY_ID?: string;
  B2_APPLICATION_KEY?: string;
  ASSETS: Fetcher;
}
type User = { id: string; email: string; password_hash: string; role: string; created_at: string };
type AuthContext = { user: User; sessionId: string | null };
const json = (data: unknown, status = 200, headers: HeadersInit = {}) => {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
};
const fail = (message: string, status = 400) => json({ error: { message } }, status);
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
const fromB64url = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4)), c => c.charCodeAt(0));
async function sha256(value: string) { return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value))); }
async function hmac(key: Uint8Array, value: string) {
  const rawKey = key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) as ArrayBuffer;
  const k = await crypto.subtle.importKey("raw", rawKey, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(value)));
}
function hex(bytes: Uint8Array) { return [...bytes].map(x => x.toString(16).padStart(2, "0")).join(""); }
const PBKDF2_ITERATIONS = 100_000; // Cloudflare Workers WebCrypto maximum
async function passwordHash(password: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, key, 256);
  return `pbkdf2$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}
async function verifyPassword(password: string, stored: string) {
  const [scheme, salt, expected] = stored.split("$");
  if (scheme !== "pbkdf2" || !salt || !expected) return false;
  const actual = await passwordHash(password, fromB64url(salt));
  return actual === stored;
}
async function createSession(env: Env, userId: string) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = hex(await sha256(token));
  const id = uuid();
  const ttl = Math.min(Math.max(Number(env.SESSION_TTL_SECONDS || 604800), 300), 2592000);
  await env.EDGEVAULT_DB.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,?)")
    .bind(id, userId, tokenHash, new Date(Date.now() + ttl * 1000).toISOString(), now()).run();
  return { token, expiresIn: ttl };
}
async function authenticate(request: Request, env: Env): Promise<AuthContext | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const tokenHash = hex(await sha256(token));
  const row = await env.EDGEVAULT_DB.prepare("SELECT s.id AS session_id,u.id,u.email,u.password_hash,u.role,u.created_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? LIMIT 1")
    .bind(tokenHash, now()).first<User & { session_id: string }>();
  if (row) return { user: row, sessionId: row.session_id };
  if (!token.startsWith("EVK_")) return null;
  const apiKey = await env.EDGEVAULT_DB.prepare("SELECT k.id AS key_id,u.id,u.email,u.password_hash,u.role,u.created_at FROM api_keys k JOIN users u ON u.id=k.user_id WHERE k.key_hash=? AND k.revoked_at IS NULL AND (k.expires_at IS NULL OR k.expires_at>?) LIMIT 1")
    .bind(tokenHash, now()).first<User & { key_id: string }>();
  if (apiKey) {
    await env.EDGEVAULT_DB.prepare("UPDATE api_keys SET last_used_at=? WHERE id=?").bind(now(), apiKey.key_id).run();
    return { user: apiKey, sessionId: null };
  }
  return null;
}
function safeEmail(value: unknown) { return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
function safeName(value: unknown) { return typeof value === "string" && value.length > 0 && value.length <= 120 && !/[\x00-\x1f\x7f]/.test(value); }
function cors(request: Request, env: Env) {
  const origin = request.headers.get("origin") || "";
  const allowed = (env.CORS_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
  const headers = new Headers({ "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-allow-headers": "Authorization,Content-Type", "access-control-max-age": "86400", "vary": "Origin" });
  if (allowed.includes("*") || allowed.includes(origin)) headers.set("access-control-allow-origin", allowed.includes("*") ? "*" : origin);
  return headers;
}
async function audit(env: Env, userId: string | null, action: string, details: unknown, request: Request) {
  await env.EDGEVAULT_DB.prepare("INSERT INTO audit_logs (id,user_id,action,details_json,ip_address,created_at) VALUES (?,?,?,?,?,?)")
    .bind(uuid(), userId, action, JSON.stringify(details ?? {}), request.headers.get("cf-connecting-ip"), now()).run();
}
function encodeRFC3986(value: string) { return encodeURIComponent(value).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase()); }
type PresignedRequest = { url: string; expiresIn: number; method: string; headers: Record<string,string> };
async function presignB2(env: Env, method: "PUT" | "GET" | "HEAD" | "DELETE", key: string, contentType = "application/octet-stream", responseContentDisposition?: string): Promise<PresignedRequest> {
  const endpoint = env.B2_ENDPOINT, bucket = env.B2_BUCKET, access = env.B2_KEY_ID, secret = env.B2_APPLICATION_KEY;
  if (!endpoint || !bucket || !access || !secret) throw new Error("Backblaze B2 is not configured. Set B2_ENDPOINT, B2_BUCKET, B2_KEY_ID and B2_APPLICATION_KEY.");
  const base = new URL(endpoint);
  const region = env.B2_REGION || "us-east-005";
  const host = base.host;
  const prefix = base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname;
  const path = `${prefix}/${encodeRFC3986(bucket)}/${key.split("/").map(encodeRFC3986).join("/")}`;
  const date = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const day = date.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const params: Record<string,string> = { "X-Amz-Algorithm":"AWS4-HMAC-SHA256", "X-Amz-Credential": `${access}/${scope}`, "X-Amz-Date":date, "X-Amz-Expires":"900", "X-Amz-SignedHeaders": method === "PUT" ? "content-type;host" : "host" };
  if (method === "GET" && responseContentDisposition) params["response-content-disposition"] = responseContentDisposition;
  const canonicalQuery = Object.keys(params).sort().map(k => `${encodeRFC3986(k)}=${encodeRFC3986(params[k])}`).join("&");
  const canonicalHeaders = method === "PUT" ? `content-type:${contentType}\nhost:${host}\n` : `host:${host}\n`;
  const signedHeaders = method === "PUT" ? "content-type;host" : "host";
  const canonical = [method,path,canonicalQuery,canonicalHeaders,signedHeaders,"UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256",date,scope,hex(await sha256(canonical))].join("\n");
  const kDate = await hmac(enc.encode("AWS4" + secret), day);
  const kRegion = await hmac(kDate, region), kService = await hmac(kRegion, "s3"), kSigning = await hmac(kService, "aws4_request");
  params["X-Amz-Signature"] = hex(await hmac(kSigning, stringToSign));
  const url = `${base.protocol}//${host}${path}?${Object.keys(params).sort().map(k => `${encodeRFC3986(k)}=${encodeRFC3986(params[k])}`).join("&")}`;
  const headers: Record<string,string> = method === "PUT" ? { "Content-Type": contentType } : {};
  return { url, expiresIn: 900, method, headers };
}

interface StorageProvider {
  presign(method: "PUT" | "GET" | "HEAD" | "DELETE", key: string, contentType?: string): Promise<{url:string;expiresIn:number;method:string;headers:Record<string,string>}>;
}
class BackblazeB2Provider implements StorageProvider {
  constructor(private readonly env: Env) {}
  presign(method: "PUT" | "GET" | "HEAD" | "DELETE", key: string, contentType = "application/octet-stream") {
    return presignB2(this.env, method, key, contentType);
  }
}
function getStorageProvider(env: Env): StorageProvider {
  return new BackblazeB2Provider(env);
}
async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "") || "/";
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(request, env) });
  if (request.method === "GET" && path.startsWith("/s/")) {
    const token = path.slice(3);
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return fail("Share link is invalid or expired.",404);
    const tokenHash = hex(await sha256(token));
    const share = await env.EDGEVAULT_DB.prepare("SELECT f.object_key,f.name FROM share_links s JOIN files f ON f.id=s.file_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND f.status='uploaded' LIMIT 1").bind(tokenHash,now()).first<{object_key:string,name:string}>();
    if (!share) return fail("Share link is invalid or expired.",404);
    const download = await presignB2(env,"GET",share.object_key,"application/octet-stream","inline");
    return Response.redirect(download.url,302);
  }
  if (request.method === "GET" && path === "/health") {
    const db = await env.EDGEVAULT_DB.prepare("SELECT 1 AS ok").first<{ok:number}>();
    await env.EDGEVAULT_KV.put("edgevault:health:last_check", now(), { expirationTtl: 3600 });
    return json({ service:"edgevault-api", status:"ok", d1:db?.ok === 1, kv:Boolean(await env.EDGEVAULT_KV.get("edgevault:health:last_check")) });
  }
  if (request.method === "GET" && path === "/") return env.ASSETS.fetch(request);
  if (request.method === "POST" && path === "/v1/auth/setup") {
    if (!env.SETUP_TOKEN) return fail("Initial setup is disabled.", 503);
    const supplied = request.headers.get("x-setup-token");
    if (!supplied || supplied !== env.SETUP_TOKEN) return fail("Invalid setup token.", 401);
    const body = await request.json().catch(() => null) as any;
    if (!safeEmail(body?.email) || typeof body?.password !== "string" || body.password.length < 12 || body.password.length > 256) return fail("Provide a valid email and a password between 12 and 256 characters.");
    const count = await env.EDGEVAULT_DB.prepare("SELECT COUNT(*) AS count FROM users").first<{count:number}>();
    if ((count?.count || 0) > 0) return fail("Initial setup has already been completed.", 409);
    const id = uuid(), hash = await passwordHash(body.password);
    await env.EDGEVAULT_DB.prepare("INSERT INTO users (id,email,password_hash,role,created_at) VALUES (?,?,?,'owner',?)").bind(id, body.email.toLowerCase(), hash, now()).run();
    await audit(env,id,"auth.setup",{email:body.email.toLowerCase()},request);
    const session = await createSession(env,id);
    return json({ user:{id,email:body.email.toLowerCase(),role:"owner"}, ...session },201);
  }
  if (request.method === "POST" && path === "/v1/auth/login") {
    const ip=request.headers.get("cf-connecting-ip") || "unknown";
    const rateKey="edgevault:login:"+ip;
    const attempts=Number(await env.EDGEVAULT_KV.get(rateKey) || 0);
    if(attempts >= 10) return fail("Too many login attempts. Try again in 15 minutes.",429);
    const body = await request.json().catch(() => null) as any;
    if (!safeEmail(body?.email) || typeof body?.password !== "string") return fail("Invalid email or password.",401);
    const user = await env.EDGEVAULT_DB.prepare("SELECT * FROM users WHERE email=? LIMIT 1").bind(body.email.toLowerCase()).first<User>();
    if (!user || !(await verifyPassword(body.password,user.password_hash))) {
      await env.EDGEVAULT_KV.put(rateKey,String(attempts+1),{expirationTtl:900});
      return fail("Invalid email or password.",401);
    }
    await env.EDGEVAULT_KV.delete(rateKey);
    const session = await createSession(env,user.id);
    await audit(env,user.id,"auth.login",{},request);
    return json({user:{id:user.id,email:user.email,role:user.role},...session});
  }
  const auth = await authenticate(request,env);
  if (request.method === "GET" && path === "/v1/auth/me") return auth ? json({user:{id:auth.user.id,email:auth.user.email,role:auth.user.role}}) : fail("Authentication required.",401);
  if (!auth) return fail("Authentication required.",401);
  if (request.method === "POST" && path === "/v1/auth/logout") {
    if(auth.sessionId) await env.EDGEVAULT_DB.prepare("UPDATE sessions SET revoked_at=? WHERE id=?").bind(now(),auth.sessionId).run();
    return json({ok:true});
  }
  if (request.method === "GET" && path === "/v1/api-keys") {
    const result=await env.EDGEVAULT_DB.prepare("SELECT id,name,key_prefix,last_used_at,expires_at,created_at FROM api_keys WHERE user_id=? AND revoked_at IS NULL ORDER BY created_at DESC").bind(auth.user.id).all();
    return json({items:result.results});
  }
  if (request.method === "POST" && path === "/v1/api-keys") {
    const body=await request.json().catch(()=>null) as any;
    if(!safeName(body?.name)) return fail("API key name is required (maximum 120 characters).");
    let expiresAt:string|null=null;
    if(body.expiresInDays !== undefined) {
      if(!Number.isInteger(body.expiresInDays) || body.expiresInDays<1 || body.expiresInDays>365) return fail("expiresInDays must be between 1 and 365.");
      expiresAt=new Date(Date.now()+body.expiresInDays*86400000).toISOString();
    }
    const raw="EVK_"+b64url(crypto.getRandomValues(new Uint8Array(32)));
    const hash=hex(await sha256(raw)), id=uuid(), prefix=raw.slice(0,12);
    await env.EDGEVAULT_DB.prepare("INSERT INTO api_keys (id,user_id,name,key_prefix,key_hash,expires_at,created_at) VALUES (?,?,?,?,?,?,?)").bind(id,auth.user.id,body.name,prefix,hash,expiresAt,now()).run();
    await audit(env,auth.user.id,"api_key.create",{keyId:id,name:body.name},request);
    return json({id,name:body.name,prefix,apiKey:raw,expiresAt,warning:"Copy this key now. It will not be shown again."},201);
  }
  if (request.method === "DELETE" && path.startsWith("/v1/api-keys/")) {
    const id=path.split("/")[3];
    const result=await env.EDGEVAULT_DB.prepare("UPDATE api_keys SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(now(),id,auth.user.id).run();
    if(!result.meta.changes) return fail("API key not found.",404);
    await audit(env,auth.user.id,"api_key.revoke",{keyId:id},request);
    return json({ok:true});
  }
  if (request.method === "GET" && path === "/v1/buckets") {
    const result = await env.EDGEVAULT_DB.prepare("SELECT id,name,provider,status,created_at FROM buckets WHERE user_id=? ORDER BY created_at DESC").bind(auth.user.id).all();
    return json({items:result.results});
  }
  if (request.method === "POST" && path === "/v1/buckets") {
    const body = await request.json().catch(() => null) as any;
    if (!safeName(body?.name) || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(body.name)) return fail("Bucket name must be 3-63 lowercase letters, numbers or hyphens.");
    const id=uuid();
    try { await env.EDGEVAULT_DB.prepare("INSERT INTO buckets (id,user_id,name,provider,status,created_at) VALUES (?,?,?,'b2','active',?)").bind(id,auth.user.id,body.name,now()).run(); }
    catch { return fail("Bucket name already exists for this account.",409); }
    await audit(env,auth.user.id,"bucket.create",{bucketId:id,name:body.name},request);
    return json({id,name:body.name,provider:"b2",status:"active"},201);
  }
  if (request.method === "GET" && path === "/v1/files") {
    const bucketId=url.searchParams.get("bucketId");
    const query = bucketId ? env.EDGEVAULT_DB.prepare("SELECT id,bucket_id,name,object_key,size_bytes,content_type,status,created_at FROM files WHERE user_id=? AND bucket_id=? ORDER BY created_at DESC LIMIT 100").bind(auth.user.id,bucketId) : env.EDGEVAULT_DB.prepare("SELECT id,bucket_id,name,object_key,size_bytes,content_type,status,created_at FROM files WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(auth.user.id);
    const result=await query.all();
    return json({items:result.results});
  }
  if (request.method === "POST" && path === "/v1/files/presign-upload") {
    const body=await request.json().catch(()=>null) as any;
    if (!safeName(body?.name) || typeof body?.contentType!=="string" || body.contentType.length>255 || !Number.isSafeInteger(body?.sizeBytes) || body.sizeBytes<0 || body.sizeBytes>5000000000) return fail("Invalid file metadata (maximum size: 5 GiB).");
    const bucket=await env.EDGEVAULT_DB.prepare("SELECT id,name FROM buckets WHERE id=? AND user_id=? AND status='active'").bind(body.bucketId,auth.user.id).first<{id:string,name:string}>();
    if(!bucket) return fail("Bucket not found.",404);
    const id=uuid(), objectKey=`users/${auth.user.id}/${id}/${body.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    const signed=await getStorageProvider(env).presign("PUT",objectKey,body.contentType);
    await env.EDGEVAULT_DB.prepare("INSERT INTO files (id,user_id,bucket_id,name,object_key,size_bytes,content_type,status,created_at) VALUES (?,?,?,?,?,?,?,'pending',?)").bind(id,auth.user.id,bucket.id,body.name,objectKey,body.sizeBytes,body.contentType,now()).run();
    await audit(env,auth.user.id,"file.upload.presign",{fileId:id,bucketId:bucket.id,sizeBytes:body.sizeBytes},request);
    return json({file:{id,name:body.name,sizeBytes:body.sizeBytes,status:"pending"},upload:signed},201);
  }
  if (request.method === "POST" && path.startsWith("/v1/files/") && path.endsWith("/share")) {
    const id = path.split("/")[3];
    const file = await env.EDGEVAULT_DB.prepare("SELECT id FROM files WHERE id=? AND user_id=? AND status='uploaded'").bind(id,auth.user.id).first<{id:string}>();
    if (!file) return fail("Uploaded file not found.",404);
    const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = hex(await sha256(token));
    const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
    await env.EDGEVAULT_DB.prepare("INSERT INTO share_links (id,file_id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,?,?)").bind(uuid(),id,auth.user.id,tokenHash,expiresAt,now()).run();
    await audit(env,auth.user.id,"file.share.create",{fileId:id,expiresAt},request);
    return json({shareUrl:`${url.origin}/s/${token}`,expiresAt},201);
  }
  if (request.method === "PUT" && path.startsWith("/v1/files/") && path.endsWith("/upload")) {
    const id=path.split("/")[3];
    const file=await env.EDGEVAULT_DB.prepare("SELECT object_key,size_bytes,content_type FROM files WHERE id=? AND user_id=? AND status='pending'").bind(id,auth.user.id).first<{object_key:string,size_bytes:number,content_type:string}>();
    if(!file) return fail("Pending upload not found.",404);
    if(file.size_bytes > 50 * 1024 * 1024) return fail("This file is too large for proxied upload; use the direct-upload route.",413);
    const signed=await getStorageProvider(env).presign("PUT",file.object_key,file.content_type || "application/octet-stream");
    let uploaded: Response;
    try {
      uploaded=await fetch(signed.url,{method:"PUT",headers:signed.headers,body:await request.arrayBuffer()});
    } catch (error) {
      return fail("Backblaze upload request failed: "+(error instanceof Error?error.message:"network error"),502);
    }
    if(!uploaded.ok) {
      const detail=(await uploaded.text().catch(()=>"")).slice(0,800);
      return fail("Backblaze rejected the upload (HTTP "+uploaded.status+"). "+detail,502);
    }
    return json({ok:true,status:"stored"});
  }
  if (request.method === "POST" && path.startsWith("/v1/files/") && path.endsWith("/complete")) {
    const id=path.split("/")[3];
    const file=await env.EDGEVAULT_DB.prepare("SELECT id,object_key FROM files WHERE id=? AND user_id=?").bind(id,auth.user.id).first<{id:string,object_key:string}>();
    if(!file) return fail("File not found.",404);
    const metadata=await env.EDGEVAULT_DB.prepare("SELECT size_bytes FROM files WHERE id=? AND user_id=?").bind(id,auth.user.id).first<{size_bytes:number}>();
    const head=await getStorageProvider(env).presign("HEAD",file.object_key);
    const check=await fetch(head.url,{method:"HEAD"});
    if(!check.ok) return fail("Object is not present in storage yet.",409);
    const actualSize=Number(check.headers.get("content-length") || -1);
    if(actualSize !== metadata?.size_bytes) return fail("Uploaded object size does not match the declared size.",409);
    await env.EDGEVAULT_DB.prepare("UPDATE files SET status='uploaded',uploaded_at=? WHERE id=? AND user_id=?").bind(now(),id,auth.user.id).run();
    return json({id,status:"uploaded",sizeBytes:actualSize});
  }
  if (request.method === "POST" && path.startsWith("/v1/files/") && path.endsWith("/presign-preview")) {
    const id=path.split("/")[3];
    const file=await env.EDGEVAULT_DB.prepare("SELECT id,object_key FROM files WHERE id=? AND user_id=? AND status='uploaded'").bind(id,auth.user.id).first<{id:string,object_key:string}>();
    if(!file) return fail("File not found.",404);
    return json({preview:await presignB2(env,"GET",file.object_key,"application/octet-stream","inline")});
  }
  if (request.method === "POST" && path.startsWith("/v1/files/") && path.endsWith("/presign-download")) {
    const id=path.split("/")[3];
    const file=await env.EDGEVAULT_DB.prepare("SELECT id,name,object_key FROM files WHERE id=? AND user_id=? AND status='uploaded'").bind(id,auth.user.id).first<{id:string,name:string,object_key:string}>();
    if(!file) return fail("File not found.",404);
    return json({file:{id:file.id,name:file.name},download:await getStorageProvider(env).presign("GET",file.object_key)});
  }
  if (request.method === "DELETE" && path.startsWith("/v1/files/")) {
    const id=path.split("/")[3];
    const file=await env.EDGEVAULT_DB.prepare("SELECT id,object_key,status FROM files WHERE id=? AND user_id=?").bind(id,auth.user.id).first<{id:string,object_key:string,status:string}>();
    if(!file) return fail("File not found.",404);
    if(file.status === "uploaded") {
      const signed=await getStorageProvider(env).presign("DELETE",file.object_key);
      const removed=await fetch(signed.url,{method:"DELETE"});
      if(!removed.ok && removed.status !== 404) return fail("Storage provider could not delete the object.",502);
    }
    await env.EDGEVAULT_DB.prepare("DELETE FROM files WHERE id=? AND user_id=?").bind(id,auth.user.id).run();
    await audit(env,auth.user.id,"file.delete",{fileId:id},request);
    return json({ok:true});
  }
  if (request.method === "GET" && path === "/v1/dashboard/summary") {
    const [buckets,files,usage]=await Promise.all([
      env.EDGEVAULT_DB.prepare("SELECT COUNT(*) AS count FROM buckets WHERE user_id=?").bind(auth.user.id).first(),
      env.EDGEVAULT_DB.prepare("SELECT COUNT(*) AS count FROM files WHERE user_id=? AND status='uploaded'").bind(auth.user.id).first(),
      env.EDGEVAULT_DB.prepare("SELECT COALESCE(SUM(size_bytes),0) AS bytes FROM files WHERE user_id=? AND status='uploaded'").bind(auth.user.id).first()
    ]);
    return json({buckets:buckets?.count||0,files:files?.count||0,storageBytes:usage?.bytes||0});
  }
  if (!path.startsWith("/v1/") && path !== "/health") return env.ASSETS.fetch(request);
  return fail("Route not found.",404);
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers=cors(request,env);
    try {
      const handled=await handle(request,env);
      // Redirect responses have immutable headers; clone before applying shared headers.
      const response=new Response(handled.body,{status:handled.status,statusText:handled.statusText,headers:new Headers(handled.headers)});
      headers.forEach((v,k)=>response.headers.set(k,v));
      response.headers.set("x-content-type-options","nosniff");
      response.headers.set("referrer-policy","no-referrer");
      response.headers.set("cache-control","no-store");
      return response;
    } catch (error) {
      const message=error instanceof Error?error.message:"Internal server error";
      console.error("edgevault_request_failed", { method: request.method, path: new URL(request.url).pathname, message, stack: error instanceof Error ? error.stack : undefined });
      return json({error:{message:message.includes("not configured")?message:"Internal server error"}},message.includes("not configured")?503:500,headers);
    }
  }
};