import { useState, useEffect, useCallback } from "react";

const MAX_BALANCE = 999;
const REDEMPTION_COSTS = {
  burst:       { cost: 25, label: "Burst Session",   desc: "Extend message limits for this session",    icon: "⚡", duration: "1 session" },
  tier:        { cost: 80, label: "Tier Upgrade",    desc: "Temporary access to higher model tier",     icon: "◈", duration: "24 hours" },
  feature:     { cost: 15, label: "Feature Flag",    desc: "Unlock experimental platform feature",      icon: "◉", duration: "7 days"   },
  vote:        { cost: 5,  label: "Vote Weight",     desc: "Cast weighted vote on feature poll",        icon: "◆", duration: "Per poll" },
  marketplace: { cost: 40, label: "Tool Access",     desc: "Rent a user-built tool or config",          icon: "◎", duration: "3 days"   },
};

function txId() {
  return "0x" + Array.from({length:8}, () => Math.floor(Math.random()*16).toString(16)).join("").toUpperCase();
}
function ts() { return new Date().toISOString(); }

const defaultState = {
  balance: 0, totalMinted: 0, totalBurned: 0,
  chain: [], activeRedemptions: [], cycleUnused: 47,
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@400;600;700&display=swap');
  *{box-sizing:border-box;margin:0;padding:0;}
  :root{
    --bg:#0a0a0c;--bg2:#0f0f14;--bg3:#141420;--panel:#12121a;
    --border:#1e1e2e;--border2:#2a2a3e;
    --amber:#f5a623;--amber2:#c47d0a;
    --red:#e05252;--green:#52e0a0;
    --text:#d4d4e8;--text2:#8888aa;--text3:#4a4a6a;
    --mono:'Share Tech Mono',monospace;--sans:'Rajdhani',sans-serif;
  }
  body{background:var(--bg);color:var(--text);font-family:var(--sans);}
  .app{min-height:100vh;background:var(--bg);
    background-image:radial-gradient(ellipse at 20% 0%,rgba(245,166,35,.05) 0%,transparent 50%),
    radial-gradient(ellipse at 80% 100%,rgba(82,82,224,.03) 0%,transparent 50%);
    padding:20px;max-width:1100px;margin:0 auto;}
  .hdr{display:flex;justify-content:space-between;align-items:flex-start;
    margin-bottom:24px;padding-bottom:20px;border-bottom:1px solid var(--border);}
  .logo{font-family:var(--mono);font-size:10px;color:var(--amber);letter-spacing:.3em;margin-bottom:4px;opacity:.8;}
  .title{font-family:var(--sans);font-size:26px;font-weight:700;letter-spacing:.05em;line-height:1;}
  .sub{font-family:var(--mono);font-size:10px;color:var(--text3);margin-top:5px;letter-spacing:.15em;}
  .badge{display:flex;align-items:center;gap:8px;background:var(--panel);border:1px solid var(--border);
    border-radius:4px;padding:7px 12px;font-family:var(--mono);font-size:10px;color:var(--text2);}
  .dot{width:7px;height:7px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green);
    animation:pulse 2s ease-in-out infinite;}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
  .hdr-btns{display:flex;gap:6px;margin-top:6px;}
  .btn-sm{background:transparent;border:1px solid var(--border2);border-radius:4px;padding:5px 10px;
    font-family:var(--mono);font-size:10px;color:var(--text3);cursor:pointer;letter-spacing:.15em;transition:all .2s;}
  .btn-sm:hover{border-color:var(--amber2);color:var(--amber2);}
  .g2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;}
  .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;margin-bottom:14px;}
  .panel{background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:18px;
    position:relative;overflow:hidden;}
  .panel::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;
    background:linear-gradient(90deg,transparent,var(--amber2),transparent);opacity:.4;}
  .plbl{font-family:var(--mono);font-size:9px;color:var(--text3);letter-spacing:.3em;
    text-transform:uppercase;margin-bottom:12px;}
  .bal-num{font-family:var(--mono);font-size:52px;color:var(--amber);
    text-shadow:0 0 30px rgba(245,166,35,.4);line-height:1;}
  .bal-unit{font-family:var(--mono);font-size:16px;color:var(--amber2);margin-left:8px;}
  .bal-cap{font-family:var(--mono);font-size:10px;color:var(--text3);margin:4px 0 12px;}
  .bar-wrap{background:var(--bg3);border-radius:2px;height:4px;overflow:hidden;margin-bottom:14px;}
  .bar{height:100%;background:linear-gradient(90deg,var(--amber2),var(--amber));border-radius:2px;
    transition:width .6s cubic-bezier(.4,0,.2,1);box-shadow:0 0 8px var(--amber);}
  .srow{display:flex;justify-content:space-between;margin-bottom:5px;}
  .slbl{font-family:var(--mono);font-size:10px;color:var(--text3);}
  .sval{font-family:var(--mono);font-size:10px;color:var(--text2);}
  .sval.g{color:var(--green)}.sval.r{color:var(--red)}.sval.a{color:var(--amber)}
  .cycle-box{display:flex;justify-content:space-between;align-items:center;
    background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:12px 14px;margin-bottom:10px;}
  .clbl{font-family:var(--mono);font-size:9px;color:var(--text3);letter-spacing:.2em;}
  .cval{font-family:var(--mono);font-size:22px;color:var(--text);}
  .cunit{font-family:var(--mono);font-size:10px;color:var(--text3);}
  .mint-btn{width:100%;background:linear-gradient(135deg,var(--amber2),var(--amber));border:none;
    border-radius:4px;padding:11px;font-family:var(--sans);font-size:13px;font-weight:700;
    color:#0a0a0c;letter-spacing:.1em;cursor:pointer;transition:all .2s;text-transform:uppercase;}
  .mint-btn:hover{filter:brightness(1.1);transform:translateY(-1px);box-shadow:0 4px 20px rgba(245,166,35,.3);}
  .mint-btn:active{transform:translateY(0);}
  .mint-btn:disabled{opacity:.3;cursor:not-allowed;transform:none;}
  .mnote{font-family:var(--mono);font-size:9px;color:var(--text3);text-align:center;
    margin-top:7px;letter-spacing:.1em;}
  .rgrid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;}
  .rcard{background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:11px;
    cursor:pointer;transition:all .2s;}
  .rcard:hover{border-color:var(--amber2);background:var(--bg2);box-shadow:0 0 20px rgba(245,166,35,.12);}
  .rcard:active{transform:scale(.98);}
  .rcard.off{opacity:.3;cursor:not-allowed;}
  .rcard.off:hover{border-color:var(--border);background:var(--bg3);box-shadow:none;}
  .rico{font-size:16px;margin-bottom:5px;display:block;}
  .rname{font-family:var(--sans);font-size:12px;font-weight:600;color:var(--text);margin-bottom:2px;}
  .rdesc{font-family:var(--mono);font-size:8px;color:var(--text3);margin-bottom:7px;line-height:1.4;}
  .rftr{display:flex;justify-content:space-between;align-items:center;}
  .rcost{font-family:var(--mono);font-size:12px;color:var(--amber);}
  .rcost::before{content:"⬡ ";font-size:8px;}
  .rdur{font-family:var(--mono);font-size:8px;color:var(--text3);}
  .chain-log{height:240px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--border2) transparent;}
  .chain-log::-webkit-scrollbar{width:3px;}
  .chain-log::-webkit-scrollbar-thumb{background:var(--border2);border-radius:2px;}
  .centry{display:grid;grid-template-columns:auto 1fr auto;gap:10px;padding:8px 0;
    border-bottom:1px solid var(--border);align-items:start;}
  .centry:last-child{border-bottom:none;}
  .ctag{font-family:var(--mono);font-size:8px;letter-spacing:.1em;padding:2px 5px;
    border-radius:2px;white-space:nowrap;margin-top:1px;}
  .ctag.MINT{background:rgba(82,224,160,.1);color:var(--green);border:1px solid rgba(82,224,160,.2);}
  .ctag.BURN{background:rgba(224,82,82,.1);color:var(--red);border:1px solid rgba(224,82,82,.2);}
  .cid{font-family:var(--mono);font-size:9px;color:var(--amber2);margin-bottom:2px;}
  .creason{font-family:var(--sans);font-size:11px;color:var(--text);margin-bottom:1px;}
  .ctime{font-family:var(--mono);font-size:8px;color:var(--text3);}
  .camount{font-family:var(--mono);font-size:13px;text-align:right;white-space:nowrap;}
  .camount.pos{color:var(--green)}.camount.neg{color:var(--red)}
  .mbox{background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:10px;text-align:center;}
  .mval{font-family:var(--mono);font-size:20px;margin-bottom:3px;}
  .mval.a{color:var(--amber)}.mval.g{color:var(--green)}.mval.r{color:var(--red)}
  .mlbl{font-family:var(--mono);font-size:8px;color:var(--text3);letter-spacing:.2em;text-transform:uppercase;}
  .brate-lbl{display:flex;justify-content:space-between;font-family:var(--mono);
    font-size:9px;color:var(--text3);margin-bottom:5px;margin-top:10px;}
  .btrack{background:var(--bg3);border-radius:2px;height:3px;overflow:hidden;}
  .bfill{height:100%;background:linear-gradient(90deg,var(--amber2),var(--red));
    border-radius:2px;transition:width .6s ease;}
  .constraint-box{margin-top:12px;padding:9px 11px;background:rgba(245,166,35,.04);
    border:1px solid rgba(245,166,35,.12);border-radius:4px;
    font-family:var(--mono);font-size:9px;color:var(--amber2);line-height:1.7;}
  .active-item{display:flex;align-items:center;gap:10px;background:var(--bg3);
    border:1px solid var(--border);border-radius:4px;padding:8px 10px;margin-bottom:6px;}
  .adot{width:6px;height:6px;border-radius:50%;background:var(--green);
    box-shadow:0 0 6px var(--green);animation:pulse 1.5s ease-in-out infinite;}
  .aname{font-family:var(--sans);font-size:12px;font-weight:600;color:var(--green);}
  .atime{font-family:var(--mono);font-size:9px;color:var(--text3);}
  .empty{font-family:var(--mono);font-size:10px;color:var(--text3);
    text-align:center;padding:20px 0;letter-spacing:.15em;}
  .footer{margin-top:20px;padding-top:14px;border-top:1px solid var(--border);
    display:flex;justify-content:space-between;}
  .ftxt{font-family:var(--mono);font-size:9px;color:var(--text3);letter-spacing:.1em;}
  .ftxt span{color:var(--amber2);}
  .toast-wrap{position:fixed;bottom:20px;right:20px;display:flex;flex-direction:column;gap:6px;z-index:999;}
  .toast{background:var(--panel);border:1px solid var(--border2);border-radius:4px;
    padding:10px 14px;font-family:var(--mono);font-size:10px;
    animation:slideIn .3s ease;max-width:260px;}
  .toast.mint{border-left:3px solid var(--green);color:var(--green);}
  .toast.burn{border-left:3px solid var(--amber);color:var(--amber);}
  .toast.error{border-left:3px solid var(--red);color:var(--red);}
  @keyframes slideIn{from{transform:translateX(16px);opacity:0}to{transform:translateX(0);opacity:1}}
`;

export default function LMAOUWallet() {
  const [w, setW] = useState(defaultState);
  const [toasts, setToasts] = useState([]);

  const toast = (msg, type = "mint") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };

  const mint = () => {
    if (w.cycleUnused <= 0) return;
    const actual = Math.min(w.cycleUnused, MAX_BALANCE - w.balance);
    if (actual <= 0) { toast("WALLET AT CAPACITY", "error"); return; }
    const ev = { id: txId(), type: "MINT", amount: actual, reason: "Cycle overflow conversion", timestamp: ts() };
    setW(p => ({ ...p, balance: p.balance + actual, totalMinted: p.totalMinted + actual,
      cycleUnused: 0, chain: [ev, ...p.chain].slice(0, 100) }));
    toast(`+ ${actual} tokens minted from cycle overflow`);
  };

  const burn = (type) => {
    const r = REDEMPTION_COSTS[type];
    if (w.balance < r.cost) { toast(`INSUFFICIENT TOKENS — need ${r.cost}`, "error"); return; }
    const ev = { id: txId(), type: "BURN", amount: -r.cost, reason: r.label, timestamp: ts() };
    const red = { id: ev.id, label: r.label, icon: r.icon, duration: r.duration, activatedAt: ts() };
    setW(p => ({ ...p, balance: p.balance - r.cost, totalBurned: p.totalBurned + r.cost,
      chain: [ev, ...p.chain].slice(0, 100),
      activeRedemptions: [red, ...p.activeRedemptions].slice(0, 8) }));
    toast(`⬡ ${r.cost} burned → ${r.label} activated`, "burn");
  };

  const simCycle = () => {
    const n = Math.floor(Math.random() * 60) + 10;
    setW(p => ({ ...p, cycleUnused: n }));
    toast(`New cycle: ${n} unused messages ready to mint`);
  };

  const reset = () => { setW(defaultState); toast("Wallet reset", "error"); };

  const burnRate = w.totalMinted > 0 ? Math.round((w.totalBurned / w.totalMinted) * 100) : 0;
  const pct = (w.balance / MAX_BALANCE) * 100;

  return (
    <>
      <style>{css}</style>
      <div className="app">

        {/* HEADER */}
        <div className="hdr">
          <div>
            <div className="logo">LLCMMAOU · LLC M MAOU · Burn-Chain Protocol v1.0</div>
            <div className="title">LMAOU Wallet</div>
            <div className="sub">LOCAL MINTER AND ORGANIZER UTILITY · CLOSED-LOOP · BURN-ON-USE</div>
          </div>
          <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
            <div className="badge"><div className="dot"/>PRIVATE CHAIN · ONLINE</div>
            <div className="hdr-btns">
              <button className="btn-sm" onClick={simCycle}>SIM NEW CYCLE</button>
              <button className="btn-sm" onClick={reset}>RESET</button>
            </div>
          </div>
        </div>

        {/* ROW 1: BALANCE + MINT */}
        <div className="g2">
          <div className="panel">
            <div className="plbl">◈ Current Balance</div>
            <div style={{display:"flex",alignItems:"baseline",marginBottom:4}}>
              <span className="bal-num">{w.balance}</span>
              <span className="bal-unit">TKN</span>
            </div>
            <div className="bal-cap">{w.balance} / {MAX_BALANCE} max capacity</div>
            <div className="bar-wrap"><div className="bar" style={{width:`${pct}%`}}/></div>
            {[["TOTAL MINTED",`+${w.totalMinted}`,"g"],["TOTAL BURNED",`-${w.totalBurned}`,"r"],
              ["CHAIN ENTRIES",w.chain.length,""],["ACTIVE REDEMPTIONS",w.activeRedemptions.length,"a"]
            ].map(([l,v,c]) => (
              <div className="srow" key={l}>
                <span className="slbl">{l}</span>
                <span className={`sval ${c}`}>{v}</span>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="plbl">◉ Cycle Overflow — Mint</div>
            <div className="cycle-box">
              <div>
                <div className="clbl">UNUSED THIS CYCLE</div>
                <div style={{marginTop:3}}><span className="cval">{w.cycleUnused}</span><span className="cunit"> msgs</span></div>
              </div>
              <div style={{textAlign:"right"}}>
                <div className="clbl">CONVERTS TO</div>
                <div style={{marginTop:3}}>
                  <span className="cval" style={{color:"var(--amber)"}}>{Math.min(w.cycleUnused, MAX_BALANCE - w.balance)}</span>
                  <span className="cunit"> TKN</span>
                </div>
              </div>
            </div>
            <button className="mint-btn" onClick={mint} disabled={w.cycleUnused<=0||w.balance>=MAX_BALANCE}>
              ⬡ Mint Overflow Tokens
            </button>
            <div className="mnote">TOKENS PERSIST INDEFINITELY · BURN-ON-USE · NON-TRANSFERABLE</div>
          </div>
        </div>

        {/* ROW 2: REDEMPTIONS */}
        <div className="panel" style={{marginBottom:14}}>
          <div className="plbl">◎ Burn Tokens — Redeem for Platform Utility</div>
          <div className="rgrid">
            {Object.entries(REDEMPTION_COSTS).map(([type, r]) => (
              <div key={type} className={`rcard ${w.balance < r.cost ? "off" : ""}`}
                onClick={() => w.balance >= r.cost && burn(type)}>
                <span className="rico">{r.icon}</span>
                <div className="rname">{r.label}</div>
                <div className="rdesc">{r.desc}</div>
                <div className="rftr">
                  <span className="rcost">{r.cost}</span>
                  <span className="rdur">{r.duration}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ROW 3: CHAIN LOG + SUPPLY + ACTIVE */}
        <div className="g3">
          <div className="panel">
            <div className="plbl">◈ Immutable Chain Log</div>
            {w.chain.length === 0
              ? <div className="empty">CHAIN EMPTY · NO TRANSACTIONS</div>
              : <div className="chain-log">
                  {w.chain.map(e => (
                    <div key={e.id} className="centry">
                      <span className={`ctag ${e.type}`}>{e.type}</span>
                      <div>
                        <div className="cid">{e.id}</div>
                        <div className="creason">{e.reason}</div>
                        <div className="ctime">{new Date(e.timestamp).toLocaleTimeString()}</div>
                      </div>
                      <div className={`camount ${e.amount>0?"pos":"neg"}`}>
                        {e.amount>0?"+":""}{e.amount}
                      </div>
                    </div>
                  ))}
                </div>
            }
          </div>

          <div className="panel">
            <div className="plbl">◆ Supply Metrics</div>
            <div className="g3" style={{marginBottom:0}}>
              {[["Minted",w.totalMinted,"a"],["Burned",w.totalBurned,"r"],["Circulating",w.balance,"g"]].map(([l,v,c])=>(
                <div className="mbox" key={l}>
                  <div className={`mval ${c}`}>{v}</div>
                  <div className="mlbl">{l}</div>
                </div>
              ))}
            </div>
            <div className="brate-lbl"><span>BURN RATE</span><span>{burnRate}%</span></div>
            <div className="btrack"><div className="bfill" style={{width:`${burnRate}%`}}/></div>
            <div style={{marginTop:12,display:"flex",flexDirection:"column",gap:4}}>
              {[["EXT. EXCHANGE","DISABLED","r"],["PEER TRANSFER","DISABLED","r"],
                ["CASH CONVERT","DISABLED","r"],["WALLET CAP",`${MAX_BALANCE} TKN`,"a"],
                ["SPEC. SURFACE","NONE","g"]].map(([l,v,c])=>(
                <div className="srow" key={l}>
                  <span className="slbl">{l}</span>
                  <span className={`sval ${c}`}>{v}</span>
                </div>
              ))}
            </div>
            <div className="constraint-box">
              CLOSED-LOOP ACTIVE<br/>
              Value = utility only.<br/>
              Cannot inflate. Cannot extract.<br/>
              Exists until burned. Burns when used.
            </div>
          </div>

          <div className="panel">
            <div className="plbl">◆ Active Redemptions</div>
            {w.activeRedemptions.length === 0
              ? <div className="empty">NO ACTIVE REDEMPTIONS</div>
              : w.activeRedemptions.map(r => (
                  <div key={r.id} className="active-item">
                    <span style={{fontSize:15}}>{r.icon}</span>
                    <div style={{flex:1}}>
                      <div className="aname">{r.label}</div>
                      <div className="atime">{r.duration} · {new Date(r.activatedAt).toLocaleTimeString()}</div>
                    </div>
                    <div className="adot"/>
                  </div>
                ))
            }
          </div>
        </div>

        {/* FOOTER */}
        <div className="footer">
          <div className="ftxt">LLCMMAOU · LLC M MAOU · <span>LMAOU v1.0</span></div>
          <div className="ftxt">Based on: <span>Token Wallet System</span> + <span>Burn-Chain Architecture</span></div>
        </div>

      </div>

      <div className="toast-wrap">
        {toasts.map(t => <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>)}
      </div>
    </>
  );
}
