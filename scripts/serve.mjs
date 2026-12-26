import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

const types={
  ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8", ".woff2":"font/woff2", ".svg":"image/svg+xml",
  ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg", ".mp4":"video/mp4",
  ".json":"application/json", ".txt":"text/plain"
};

export function localServer(base="."){
  const root=path.resolve(base);
  return http.createServer(async(req,res)=>{
    try{
      const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
      const file=path.resolve(root,"."+pathname+(pathname.endsWith("/")?"index.html":""));
      const type=types[path.extname(file)];
      if(!file.startsWith(root+path.sep)||!type)throw new Error();
      const data=await fs.readFile(file);
      const headers={"Content-Type":type,"Cache-Control":"no-store"};
      const range=type==="video/mp4" && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range||"");
      if(range){
        const start=Number(range[1]),end=range[2]?Math.min(+range[2],data.length-1):data.length-1;
        if(start>end){
          res.writeHead(416,{"Content-Range":`bytes */${data.length}`});
          res.end();return;
        }
        res.writeHead(206,{...headers,"Accept-Ranges":"bytes","Content-Length":end-start+1,
          "Content-Range":`bytes ${start}-${end}/${data.length}`});
        res.end(data.subarray(start,end+1));return;
      }
      res.writeHead(200,{...headers,"Content-Length":data.length});
      res.end(data);
    }catch{res.writeHead(404);res.end("Not found")}
  });
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||4173);
  const pages=process.argv.includes("--pages");
  const server=localServer(pages?"build/site":".");
  server.listen(port,"127.0.0.1",()=>{
    console.log(`Courtline 27 http://127.0.0.1:${server.address().port}/${pages?"highlights/":""}`);
  });
}
