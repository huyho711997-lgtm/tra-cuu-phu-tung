import UIKit
import WebKit
import PhotosUI
let env = ProcessInfo.processInfo.environment
let S = env["S"] ?? "sheet-remove", C = env["C"] ?? "none"
let html = """
<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"><style>
body{margin:0;background:#eef}p{height:60px;margin:0;font:18px sans-serif;padding:4px 20px}
html.lock,html.lock body{overflow:hidden}
#top{position:fixed;top:0;left:0;right:0;height:60px;background:#00f;z-index:5}#nav{position:fixed;bottom:0;left:0;right:0;height:90px;background:#f0f;z-index:5}
.sh{position:fixed;inset:0;z-index:9;background:#0008;display:flex;flex-direction:column;justify-content:flex-end}.sh div{background:#fff;padding:20px 20px 60px}
textarea{width:90%;height:60px;font-size:16px}button{font-size:18px;height:50px;width:140px}
</style></head><body><div id=top></div><div id=c></div><div id=nav></div><script>
const S='\(S)',C='\(C)',q=x=>document.querySelector(x),vv=visualViewport,H=document.documentElement;
q('#c').innerHTML=Array.from({length:14},(_,i)=>'<p>dong '+i+'</p>').join('')+'<div id=slot></div>'+Array.from({length:12},(_,i)=>'<p>cuoi '+i+'</p>').join('');
const post=t=>webkit.messageHandlers.m.postMessage(t);
const M=()=>'off='+Math.round(vv.offsetTop)+' vvh='+Math.round(vv.height)+' inner='+innerHeight+' client='+H.clientHeight+' y='+Math.round(scrollY)+' max='+(H.scrollHeight-H.clientHeight)+' ae='+document.activeElement.tagName;
setInterval(()=>post('M '+M()),150);
function cure(){
 if(C==='nudge'){const y=scrollY;scrollTo(0,0);requestAnimationFrame(()=>scrollTo(0,y));}
 if(C==='meta'){const m=q('meta'),o=m.content;m.content=o.replace('viewport-fit=cover','viewport-fit=auto');setTimeout(()=>{m.content=o;},120);}
 if(C==='frame')post('FRAME');
 if(C==='refocus'){const i=document.createElement('input');i.style.cssText='position:fixed;top:80px;opacity:0;font-size:16px';i.setAttribute('inputmode','none');document.body.append(i);i.focus({preventScroll:true});setTimeout(()=>{i.blur();setTimeout(()=>i.remove(),300);},300);}
}
function done(){if(C!=='none')setTimeout(cure,1500);}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S==='bg-blur')q('textarea').blur();if(document.hidden&&S==='bg-remove')q('#slot').innerHTML='';if(!document.hidden&&S==='fg-remove')q('#slot').innerHTML='';});
if(S.startsWith('pick')){scrollTo(0,500);q('#slot').innerHTML='<textarea aria-label=o></textarea>';window.done=done;}
else if(S.startsWith('plain')||S.startsWith('bg')||S.startsWith('fg')){q('#slot').innerHTML='<textarea aria-label=o></textarea><br><button id=x>DONG</button>';scrollTo(0,500);
 q('#x').onclick=()=>{if(S==='plain-blur')q('textarea').blur();else q('#slot').innerHTML='';done();};}
else{scrollTo(0,500);H.classList.add('lock');const d=document.createElement('div');d.className='sh';d.innerHTML='<div><button id=x>DONG</button><br><textarea aria-label=o></textarea></div>';document.body.append(d);
 q('#x').onclick=()=>{if(S==='sheet-blur')q('textarea').blur();d.remove();if(S==='sheet-later')setTimeout(()=>H.classList.remove('lock'),2000);else H.classList.remove('lock');done();};}
</script></body></html>
"""
class VC: UIViewController, WKScriptMessageHandler, PHPickerViewControllerDelegate {
    func picker(_ p: PHPickerViewController, didFinishPicking r: [PHPickerResult]) { p.dismiss(animated: true); web.evaluateJavaScript("done()") }
    @objc func pick() { var c = PHPickerConfiguration(); c.filter = .images; c.selectionLimit = 12; let p = PHPickerViewController(configuration: c); p.delegate = self; present(p, animated: true) }
    var log = ""
    @objc func kb(_ n: Notification) { let f = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect) ?? .zero, l = (n.userInfo?[UIResponder.keyboardIsLocalUserInfoKey] as? Bool) ?? true; log += " \(n.name.rawValue.replacingOccurrences(of: "UIKeyboard", with: "").replacingOccurrences(of: "Notification", with: ""))(\(Int(f.minY)),\(Int(f.height)),\(l ? "app" : "ngoài"))" }
    let web: WKWebView = { let c = WKWebViewConfiguration(); let w = WKWebView(frame: .zero, configuration: c); w.scrollView.contentInsetAdjustmentBehavior = .never; return w }()
    let lab = UILabel()
    override func loadView() { view = web }
    override func viewDidLoad() {
        web.configuration.userContentController.add(self, name: "m")
        lab.frame = CGRect(x: 0, y: 200, width: 390, height: 20); lab.font = .systemFont(ofSize: 8); lab.accessibilityIdentifier = "lab"; lab.isAccessibilityElement = true
        web.loadHTMLString(html, baseURL: URL(string: "https://example.com"))
    }
    override func viewDidAppear(_ a: Bool) { view.window?.addSubview(lab); if S.hasPrefix("pick") { let b = UIButton(frame: CGRect(x: 20, y: 90, width: 120, height: 50)); b.setTitle("ANH", for: .normal); b.backgroundColor = .darkGray; b.accessibilityIdentifier = "ANH"; b.addTarget(self, action: #selector(pick), for: .touchUpInside); view.addSubview(b) }
        for n in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillHideNotification, UIResponder.keyboardDidHideNotification] { NotificationCenter.default.addObserver(self, selector: #selector(kb(_:)), name: n, object: nil) } }
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
        let t = m.body as? String ?? ""
        if t == "FRAME" { var f = web.frame; f.size.height -= 1; web.frame = f; DispatchQueue.main.async { f.size.height += 1; self.web.frame = f }; return }
        let s = web.scrollView; lab.text = t + " inset=\(Int(s.contentInset.bottom)) adj=\(Int(s.adjustedContentInset.bottom)) so=\(Int(s.contentOffset.y))" + log
    }
}
class App: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds); window?.rootViewController = VC(); window?.makeKeyAndVisible(); return true }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(App.self))
