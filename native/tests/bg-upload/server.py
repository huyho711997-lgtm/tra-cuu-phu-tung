# Máy chủ giả: nhận ảnh (chậm, thỉnh thoảng báo bận) và phiếu. Ghi nhật ký có mốc giờ để đối chiếu với lúc thoát app.
import json, re, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
T0=time.time(); L=threading.Lock(); S=dict(put={},ok=[],commit=[],state=None,state_at=0,wake=[],bad=[],try503=set())
class H(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a): pass
    def out(self,code,o):
        b=json.dumps(o).encode(); self.send_response(code); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self): return self.rfile.read(int(self.headers.get('Content-Length') or 0))
    def do_PUT(self):
        d=self.body(); i=self.path.split('/')[-1]; k=int(i.split('-')[1]); time.sleep(8)   # chậm để phần lớn ảnh phải tải khi app đã ra ngoài
        with L:
            S['put'][i]=S['put'].get(i,0)+1
            if len(d)!=300000 or self.headers.get('Content-Range')!='bytes 0-299999/300000': S['bad'].append([i,len(d),self.headers.get('Content-Range')])
            if i[0]!='a' and k%10==3 and i not in S['try503']: S['try503'].add(i); return self.out(503,{})
            if i.startswith('x-') : return self.out(404,{})
            if i not in S['ok']: S['ok'].append(i)
        self.out(200,{'id':'F'+i,'name':i})
    def do_POST(self):
        d=json.loads(self.body() or b'{}')
        with L:
            if self.path=='/state': S['state']=d; S['state_at']=time.time()-T0
            else:
                r=[]
                for x in d['items']:
                    good=x['ticket']=='ve-'+x['fileId'][1:]; r.append({'ok':good,'retry':False}); S['commit'].append([x['fileId'][1:],round(time.time()-T0,1)])
                return self.out(200,{'results':r})
        self.out(200,{})
    def do_GET(self):
        with L:
            if self.path=='/wake': S['wake'].append(round(time.time()-T0,1)); return self.out(200,{})
            self.out(200,{**S,'try503':len(S['try503']),'now':time.time()-T0})
ThreadingHTTPServer(('127.0.0.1',8765),H).serve_forever()
