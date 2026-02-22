import { useState, useEffect, useCallback } from "react";

// ── BURN-CHAIN ENGINE ──────────────────────────────────────────────────────────
// Simulates immutable chain mechanics: mint, burn, persist, audit
// Designed to be portable: swap storage layer for real blockchain calls

const STORAGE_KEY = "llcmmaou_wallet_v1";
const MAX_BALANCE = 999;
const REDEMPTION_COSTS = {
  burst: { cost: 25, label: "Burst Session", desc: "Extend message limits for this session", icon: "⚡", duration: "1 session" },
  tier: { cost: 80, label: "Tier Upgrade", desc: "Temporary access to higher model tier", icon: "◈", duration: "24 hours" },
  feature: { cost: 15, label: "Feature Flag", desc: "Unlock experimental platform feature", icon: "◉", duration: "7 days" },
  vote: { cost: 5, label: "Vote Weight", desc: "Cast weighted vote on feature poll", icon: "◆", duration: "Per poll" },
  marketplace: { cost: 40, label: "Tool Access", desc: "Rent a user-built tool or config", icon: "◎", duration: "3 days" },
};

function generateTxId() {
  return "0x" + Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join("").toUpperCase();
}

function getTimestamp() {
  return new Date().toISOString();
}

function createMintEvent(amount, reason) {
  return { id: generateTxId(), type: "MINT", amount, reason, timestamp: getTimestamp(), block: Math.floor(Date.now() / 1000) };
}

function createBurnEvent(amount, redeemType) {
  return { id: generateTxId(), type: "BURN", amount: -amount, reason: REDEMPTION_COSTS[redeemType]?.label || redeemType, timestamp: getTimestamp(), block: Math.floor(Date.now() / 1000) };
}

const defaultState = {
  balance: 0,
  totalMinted: 0,
  totalBurned: 0,
  chain: [],
  activeRedemptions: [],
  cycleUnused: 47,
};

// ── STYLES ────────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@300;400;600;700&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0a0a0c;
    --bg2: #0f0f14;
    --bg3: #141420;
    --panel: #12121a;
    --border: #1e1e2e;
    --border2: #2a2a3e;
    --amber: #f5a623;
    --amber2: #c47d0a;
    --amber3: #ffcc60;
    --red: #e05252;
    --green: #52e0a0;
    --blue: #527ae0;
    --text: #d4d4e8;
    --text2: #8888aa;
    --text3: #4a4a6a;
    --mono: 'Share Tech Mono', monospace;
    --sans: 'Rajdhani', sans-serif;
    --glow: 0 0 20px rgba(245, 166, 35, 0.15);
    --glow2: 0 0 40px rgba(245, 166, 35, 0.08);
  }

  body { background: var(--bg); color: var(--text); font-family: var(--sans); }

  .app {
    min-height: 100vh;
    background: var(--bg);
    background-image:
      radial-gradient(ellipse at 20% 0%, rgba(245,166,35,0.04) 0%, transparent 50%),
      radial-gradient(ellipse at 80% 100%, rgba(82,82,224,0.03) 0%, transparent 50%);
    padding: 24px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 32px;
    padding-bottom: 24px;
    border-bottom: 1px solid var(--border);
  }

  .header-left {}

  .logo {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--amber);
    letter-spacing: 0.3em;
    text-transform: uppercase;
    margin-bottom: 6px;
    opacity: 0.8;
  }

  .title {
    font-family: var(--sans);
    font-size: 28px;
    font-weight: 700;
    color: var(--text);
    letter-spacing: 0.05em;
    line-height: 1;
  }

  .subtitle {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text3);
    margin-top: 6px;
    letter-spacing: 0.15em;
  }

  .network-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 8px 14px;
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text2);
  }

  .network-dot {
    width: 7px; height: 7px;
    border-radius: 50%;
    background: var(--green);
    box-shadow: 0 0 8px var(--green);
    animation: pulse 2s ease-in-out infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }

  .grid-main {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-bottom: 16px;
  }

  .grid-bottom {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .panel {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 20px;
    position: relative;
    overflow: hidden;
  }

  .panel::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--amber2), transparent);
    opacity: 0.4;
  }

  .panel-label {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
    letter-spacing: 0.3em;
    text-transform: uppercase;
    margin-bottom: 14px;
  }

  /* BALANCE PANEL */
  .balance-display {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 4px;
  }

  .balance-number {
    font-family: var(--mono);
    font-size: 56px;
    font-weight: 400;
    color: var(--amber);
    text-shadow: 0 0 30px rgba(245,166,35,0.4);
    line-height: 1;
  }

  .balance-unit {
    font-family: var(--mono);
    font-size: 18px;
    color: var(--amber2);
  }

  .balance-cap {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text3);
    margin-bottom: 16px;
  }

  .balance-bar-wrap {
    background: var(--bg3);
    border-radius: 2px;
    height: 4px;
    overflow: hidden;
    margin-bottom: 16px;
  }

  .balance-bar {
    height: 100%;
    background: linear-gradient(90deg, var(--amber2), var(--amber));
    border-radius: 2px;
    transition: width 0.6s cubic-bezier(0.4,0,0.2,1);
    box-shadow: 0 0 8px var(--amber);
  }

  .stat-row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
  }

  .stat-label {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text3);
  }

  .stat-value {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text2);
  }

  .stat-value.green { color: var(--green); }
  .stat-value.red { color: var(--red); }
  .stat-value.amber { color: var(--amber); }

  /* MINT PANEL */
  .cycle-display {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--bg3);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 14px 16px;
    margin-bottom: 12px;
  }

  .cycle-label {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
    letter-spacing: 0.2em;
  }

  .cycle-value {
    font-family: var(--mono);
    font-size: 24px;
    color: var(--text);
  }

  .cycle-unit {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text3);
  }

  .mint-btn {
    width: 100%;
    background: linear-gradient(135deg, var(--amber2) 0%, var(--amber) 100%);
    border: none;
    border-radius: 4px;
    padding: 12px;
    font-family: var(--sans);
    font-size: 14px;
    font-weight: 700;
    color: #0a0a0c;
    letter-spacing: 0.1em;
    cursor: pointer;
    transition: all 0.2s;
    text-transform: uppercase;
  }

  .mint-btn:hover { filter: brightness(1.1); transform: translateY(-1px); box-shadow: 0 4px 20px rgba(245,166,35,0.3); }
  .mint-btn:active { transform: translateY(0); }
  .mint-btn:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }

  .mint-note {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
    text-align: center;
    margin-top: 8px;
    letter-spacing: 0.1em;
  }

  /* REDEMPTION PANEL */
  .redeem-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .redeem-card {
    background: var(--bg3);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 12px;
    cursor: pointer;
    transition: all 0.2s;
    position: relative;
    overflow: hidden;
  }

  .redeem-card:hover {
    border-color: var(--amber2);
    background: var(--bg2);
    box-shadow: var(--glow);
  }

  .redeem-card:active { transform: scale(0.98); }

  .redeem-card.disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }

  .redeem-card.disabled:hover {
    border-color: var(--border);
    background: var(--bg3);
    box-shadow: none;
  }

  .redeem-icon {
    font-size: 18px;
    margin-bottom: 6px;
    display: block;
  }

  .redeem-name {
    font-family: var(--sans);
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
    margin-bottom: 2px;
  }

  .redeem-desc {
    font-family: var(--mono);
    font-size: 9px;
    color: var(--text3);
    margin-bottom: 8px;
    line-height: 1.4;
  }

  .redeem-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .redeem-cost {
    font-family: var(--mono);
    font-size: 13px;
    color: var(--amber);
  }

  .redeem-cost::before { content: "⬡ "; font-size: 9px; }

  .redeem-duration {
    font-family: var(--mono);
    font-size: 9px;
    color: var(--text3);
  }

  /* ACTIVE REDEMPTIONS */
  .active-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .active-item {
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--bg3);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 10px 12px;
  }

  .active-icon { font-size: 16px; }

  .active-info { flex: 1; }

  .active-name {
    font-family: var(--sans);
    font-size: 13px;
    font-weight: 600;
    color: var(--green);
  }

  .active-time {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
  }

  .active-dot {
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--green);
    box-shadow: 0 0 6px var(--green);
    animation: pulse 1.5s ease-in-out infinite;
  }

  .empty-state {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--text3);
    text-align: center;
    padding: 24px 0;
    letter-spacing: 0.15em;
  }

  /* CHAIN LOG */
  .chain-log {
    height: 280px;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--border2) transparent;
  }

  .chain-log::-webkit-scrollbar { width: 4px; }
  .chain-log::-webkit-scrollbar-track { background: transparent; }
  .chain-log::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 2px; }

  .chain-entry {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
    align-items: start;
  }

  .chain-entry:last-child { border-bottom: none; }

  .chain-type {
    font-family: var(--mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    padding: 2px 6px;
    border-radius: 2px;
    white-space: nowrap;
    margin-top: 1px;
  }

  .chain-type.MINT {
    background: rgba(82, 224, 160, 0.1);
    color: var(--green);
    border: 1px solid rgba(82, 224, 160, 0.2);
  }

  .chain-type.BURN {
    background: rgba(224, 82, 82, 0.1);
    color: var(--red);
    border: 1px solid rgba(224, 82, 82, 0.2);
  }

  .chain-details {}

  .chain-id {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--amber2);
    margin-bottom: 2px;
  }

  .chain-reason {
    font-family: var(--sans);
    font-size: 12px;
    color: var(--text);
    margin-bottom: 2px;
  }

  .chain-time {
    font-family: var(--mono);
    font-size: 9px;
    color: var(--text3);
  }

  .chain-amount {
    font-family: var(--mono);
    font-size: 14px;
    text-align: right;
    white-space: nowrap;
  }

  .chain-amount.pos { color: var(--green); }
  .chain-amount.neg { color: var(--red); }

  /* SUPPLY METRICS */
  .metrics-grid {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 12px;
    margin-bottom: 16px;
  }

  .metric-box {
    background: var(--bg3);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 12px;
    text-align: center;
  }

  .metric-val {
    font-family: var(--mono);
    font-size: 22px;
    margin-bottom: 4px;
  }

  .metric-val.amber { color: var(--amber); }
  .metric-val.green { color: var(--green); }
  .metric-val.red { color: var(--red); }

  .metric-lbl {
    font-family: var(--mono);
    font-size: 9px;
    color: var(--text3);
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }

  .burn-rate-bar {
    margin-top: 12px;
  }

  .burn-rate-label {
    display: flex;
    justify-content: space-between;
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
    margin-bottom: 6px;
  }

  .burn-track {
    background: var(--bg3);
    border-radius: 2px;
    height: 3px;
    overflow: hidden;
  }

  .burn-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--amber2), var(--red));
    border-radius: 2px;
    transition: width 0.6s ease;
  }

  /* TOAST */
  .toast-container {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 1000;
  }

  .toast {
    background: var(--panel);
    border: 1px solid var(--border2);
    border-radius: 4px;
    padding: 12px 16px;
    font-family: var(--mono);
    font-size: 11px;
    animation: slideIn 0.3s ease;
    max-width: 280px;
  }

  .toast.mint { border-left: 3px solid var(--green); color: var(--green); }
  .toast.burn { border-left: 3px solid var(--amber); color: var(--amber); }
  .toast.error { border-left: 3px solid var(--red); color: var(--red); }

  @keyframes slideIn {
    from { transform: translateX(20px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }

  .full-width { grid-column: 1 / -1; }

  .section-divider {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 20px 0 16px;
  }

  .section-divider-line {
    flex: 1;
    height: 1px;
    background: var(--border);
  }

  .section-divider-text {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
    letter-spacing: 0.3em;
  }

  .footer {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .footer-text {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--text3);
    letter-spacing: 0.1em;
  }

  .footer-text span { color: var(--amber2); }
`;

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function TokenWallet() {
  const [wallet, setWallet] = useState(defaultState);
  const [toasts, setToasts] = useState([]);

  // Load from persistent storage
  useEffect(() => {
    (async () => {
      try {
        const saved = await window.storage.get(STORAGE_KEY);
        if (saved) setWallet(JSON.parse(saved.value));
      } catch (_) {
        // First run
      }
    })();
  }, []);

  // Save to persistent storage
  const persist = useCallback(async (state) => {
    try {
      await window.storage.set(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }, []);

  const addToast = (msg, type = "mint") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  };

  // MINT — converts unused cycle messages to tokens
  const handleMint = () => {
    if (wallet.cycleUnused <= 0) return;
    const amount = wallet.cycleUnused;
    const newBalance = Math.min(wallet.balance + amount, MAX_BALANCE);
    const actual = newBalance - wallet.balance;
    if (actual <= 0) { addToast("WALLET AT CAPACITY — max 999 tokens", "error"); return; }
    const event = createMintEvent(actual, "Cycle overflow conversion");
    const next = {
      ...wallet,
      balance: newBalance,
      totalMinted: wallet.totalMinted + actual,
      cycleUnused: 0,
      chain: [event, ...wallet.chain].slice(0, 100),
    };
    setWallet(next);
    persist(next);
    addToast(`+ ${actual} tokens minted from cycle overflow`, "mint");
  };

  // BURN — redeem tokens for platform utility
  const handleBurn = (type) => {
    const r = REDEMPTION_COSTS[type];
    if (!r) return;
    if (wallet.balance < r.cost) { addToast(`INSUFFICIENT TOKENS — need ${r.cost}`, "error"); return; }
    const event = createBurnEvent(r.cost, type);
    const redemption = { id: event.id, type, label: r.label, icon: r.icon, duration: r.duration, activatedAt: getTimestamp() };
    const next = {
      ...wallet,
      balance: wallet.balance - r.cost,
      totalBurned: wallet.totalBurned + r.cost,
      chain: [event, ...wallet.chain].slice(0, 100),
      activeRedemptions: [redemption, ...wallet.activeRedemptions].slice(0, 10),
    };
    setWallet(next);
    persist(next);
    addToast(`⬡ ${r.cost} tokens burned → ${r.label} activated`, "burn");
  };

  // Simulate new cycle (for demo)
  const handleNewCycle = () => {
    const unused = Math.floor(Math.random() * 60) + 10;
    const next = { ...wallet, cycleUnused: unused };
    setWallet(next);
    persist(next);
    addToast(`New cycle: ${unused} unused messages available to mint`, "mint");
  };

  // Reset (for demo)
  const handleReset = async () => {
    try { await window.storage.delete(STORAGE_KEY); } catch (_) {}
    setWallet(defaultState);
    addToast("Wallet reset to defaults", "error");
  };

  const burnRate = wallet.totalMinted > 0 ? Math.round((wallet.totalBurned / wallet.totalMinted) * 100) : 0;
  const balancePct = (wallet.balance / MAX_BALANCE) * 100;

  return (
    <>
      <style>{css}</style>
      <div className="app">

        {/* HEADER */}
        <div className="header">
          <div className="header-left">
            <div className="logo">LLCMMAOU · Burn-Chain Protocol v1.0</div>
            <div className="title">LMAOU Wallet</div>
            <div className="subtitle">LOCAL MINTER AND ORGANIZER UTILITY · CLOSED-LOOP · BURN-ON-USE</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            <div className="network-badge">
              <div className="network-dot" />
              PRIVATE CHAIN · ONLINE
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={handleNewCycle}
                style={{ background: "transparent", border: "1px solid var(--border2)", borderRadius: 4, padding: "6px 12px", fontFamily: "var(--mono)", fontSize: 10, color: "var(--text3)", cursor: "pointer", letterSpacing: "0.15em" }}
              >
                SIM NEW CYCLE
              </button>
              <button
                onClick={handleReset}
                style={{ background: "transparent", border: "1px solid var(--border)", borderRadius: 4, padding: "6px 12px", fontFamily: "var(--mono)", fontSize: 10, color: "var(--text3)", cursor: "pointer", letterSpacing: "0.15em" }}
              >
                RESET
              </button>
            </div>
          </div>
        </div>

        {/* TOP GRID */}
        <div className="grid-main">

          {/* WALLET BALANCE */}
          <div className="panel">
            <div className="panel-label">◈ Current Balance</div>
            <div className="balance-display">
              <div className="balance-number">{wallet.balance}</div>
              <div className="balance-unit">TKN</div>
            </div>
            <div className="balance-cap">{wallet.balance} / {MAX_BALANCE} max capacity</div>
            <div className="balance-bar-wrap">
              <div className="balance-bar" style={{ width: `${balancePct}%` }} />
            </div>
            <div className="stat-row">
              <span className="stat-label">TOTAL MINTED</span>
              <span className="stat-value green">+{wallet.totalMinted}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">TOTAL BURNED</span>
              <span className="stat-value red">-{wallet.totalBurned}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">CHAIN ENTRIES</span>
              <span className="stat-value">{wallet.chain.length}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">ACTIVE REDEMPTIONS</span>
              <span className="stat-value amber">{wallet.activeRedemptions.length}</span>
            </div>
          </div>

          {/* MINT PANEL */}
          <div className="panel">
            <div className="panel-label">◉ Cycle Overflow — Mint</div>
            <div className="cycle-display">
              <div>
                <div className="cycle-label">UNUSED MESSAGES THIS CYCLE</div>
                <div style={{ marginTop: 4 }}>
                  <span className="cycle-value">{wallet.cycleUnused}</span>
                  <span className="cycle-unit"> msgs</span>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="cycle-label">CONVERTS TO</div>
                <div style={{ marginTop: 4 }}>
                  <span className="cycle-value" style={{ color: "var(--amber)" }}>{Math.min(wallet.cycleUnused, MAX_BALANCE - wallet.balance)}</span>
                  <span className="cycle-unit"> TKN</span>
                </div>
              </div>
            </div>
            <button
              className="mint-btn"
              onClick={handleMint}
              disabled={wallet.cycleUnused <= 0 || wallet.balance >= MAX_BALANCE}
            >
              ⬡ Mint Overflow Tokens
            </button>
            <div className="mint-note">
              TOKENS PERSIST INDEFINITELY · BURN-ON-USE · NON-TRANSFERABLE
            </div>

            <div style={{ marginTop: 16, padding: "12px", background: "var(--bg3)", borderRadius: 4, border: "1px solid var(--border)" }}>
              <div className="panel-label" style={{ marginBottom: 8 }}>◆ Active Redemptions</div>
              {wallet.activeRedemptions.length === 0 ? (
                <div className="empty-state">NO ACTIVE REDEMPTIONS</div>
              ) : (
                <div className="active-list">
                  {wallet.activeRedemptions.slice(0, 3).map(r => (
                    <div key={r.id} className="active-item">
                      <span className="active-icon">{r.icon}</span>
                      <div className="active-info">
                        <div className="active-name">{r.label}</div>
                        <div className="active-time">{r.duration} · activated {new Date(r.activatedAt).toLocaleTimeString()}</div>
                      </div>
                      <div className="active-dot" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* REDEMPTION GRID */}
        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-label">◎ Burn Tokens — Redeem for Platform Utility</div>
          <div className="redeem-grid">
            {Object.entries(REDEMPTION_COSTS).map(([type, r]) => (
              <div
                key={type}
                className={`redeem-card ${wallet.balance < r.cost ? "disabled" : ""}`}
                onClick={() => wallet.balance >= r.cost && handleBurn(type)}
              >
                <span className="redeem-icon">{r.icon}</span>
                <div className="redeem-name">{r.label}</div>
                <div className="redeem-desc">{r.desc}</div>
                <div className="redeem-footer">
                  <span className="redeem-cost">{r.cost}</span>
                  <span className="redeem-duration">{r.duration}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* BOTTOM GRID */}
        <div className="grid-bottom">

          {/* CHAIN LOG */}
          <div className="panel">
            <div className="panel-label">◈ Immutable Chain Log</div>
            {wallet.chain.length === 0 ? (
              <div className="empty-state">NO TRANSACTIONS · CHAIN EMPTY</div>
            ) : (
              <div className="chain-log">
                {wallet.chain.map(entry => (
                  <div key={entry.id} className="chain-entry">
                    <span className={`chain-type ${entry.type}`}>{entry.type}</span>
                    <div className="chain-details">
                      <div className="chain-id">{entry.id}</div>
                      <div className="chain-reason">{entry.reason}</div>
                      <div className="chain-time">{new Date(entry.timestamp).toLocaleString()}</div>
                    </div>
                    <div className={`chain-amount ${entry.amount > 0 ? "pos" : "neg"}`}>
                      {entry.amount > 0 ? "+" : ""}{entry.amount}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SUPPLY METRICS */}
          <div className="panel">
            <div className="panel-label">◆ Supply Metrics</div>
            <div className="metrics-grid">
              <div className="metric-box">
                <div className="metric-val amber">{wallet.totalMinted}</div>
                <div className="metric-lbl">Minted</div>
              </div>
              <div className="metric-box">
                <div className="metric-val red">{wallet.totalBurned}</div>
                <div className="metric-lbl">Burned</div>
              </div>
              <div className="metric-box">
                <div className="metric-val green">{wallet.balance}</div>
                <div className="metric-lbl">Circulating</div>
              </div>
            </div>

            <div className="burn-rate-bar">
              <div className="burn-rate-label">
                <span>BURN RATE</span>
                <span>{burnRate}%</span>
              </div>
              <div className="burn-track">
                <div className="burn-fill" style={{ width: `${burnRate}%` }} />
              </div>
            </div>

            <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="stat-row">
                <span className="stat-label">EXTERNAL EXCHANGE</span>
                <span className="stat-value red">DISABLED</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">PEER TRANSFER</span>
                <span className="stat-value red">DISABLED</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">CASH CONVERSION</span>
                <span className="stat-value red">DISABLED</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">WALLET CAP</span>
                <span className="stat-value amber">{MAX_BALANCE} TKN</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">CHAIN TYPE</span>
                <span className="stat-value">PRIVATE · CLOSED-LOOP</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">SPECULATIVE SURFACE</span>
                <span className="stat-value green">NONE</span>
              </div>
            </div>

            <div style={{ marginTop: 16, padding: "10px 12px", background: "rgba(245,166,35,0.05)", border: "1px solid rgba(245,166,35,0.15)", borderRadius: 4 }}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--amber2)", lineHeight: 1.6 }}>
                CLOSED-LOOP CONSTRAINT ACTIVE<br />
                Token value = platform utility only.<br />
                Cannot inflate. Cannot be extracted.<br />
                Exists until burned. Burns when used.
              </div>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="footer">
          <div className="footer-text">
            LLCMMAOU · LLC M MAOU · BURN-CHAIN PROTOCOL · LMAOU v1.0
          </div>
          <div className="footer-text">
            Based on: <span>Message Token Wallet System</span> + <span>Burn-Chain Architecture</span> docs
          </div>
        </div>

      </div>

      {/* TOASTS */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </>
  );
}
