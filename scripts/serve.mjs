import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root=process.cwd(),port=Number(process.env.PORT||4173);
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".woff2":"font/woff2",".svg":"image/svg+xml",".png":"image/png",".json":"application/json",".txt":"text/plain"};
http.createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  const file=path.resolve(root,"."+(pathname==="/"?"/index.html":pathname));
  if(!file.startsWith(root+path.sep)||!types[path.extname(file)])throw new Error();
  const data=await fs.readFile(file);
  res.writeHead(200,{"Content-Type":types[path.extname(file)],"Cache-Control":"no-store"});res.end(data);
 }catch{res.writeHead(404);res.end("Not found")}
}).listen(port,"127.0.0.1",()=>console.log(`Courtline 27 http://127.0.0.1:${port}`));
