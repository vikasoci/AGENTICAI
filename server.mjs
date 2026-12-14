import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const files=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/app.mjs','app.mjs'],['/engine.mjs','engine.mjs']])
export const server=createServer(async(req,res)=>{
  const file=files.get(req.url.split('?')[0])
  if (!file) return res.writeHead(404).end()
  try {
    const body=await readFile(new URL(file,import.meta.url))
    const type=file.endsWith('html')?'text/html':file.endsWith('css')?'text/css':'text/javascript'
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(body)
  } catch {
    res.writeHead(500).end()
  }
})
if(import.meta.main) {
  const port=Number(process.env.PORT||8093)
  server.listen(port,'127.0.0.1',()=>console.log('PulseOps running at http://127.0.0.1:'+port))
}
