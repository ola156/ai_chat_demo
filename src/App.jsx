import { useState, useRef, useEffect } from "react";

// ---- Design tokens ----
// bg: #F0F5F2 (sage mist)  ink: #14261F  brand: #2F7A66  accent: #F2934A
// bubble: #E4EFE9  border: #D7E3DC

const SERVICES = [
  { id: "cleaning", label: "Cleaning & Checkup", duration: "45 min" },
  { id: "whitening", label: "Teeth Whitening", duration: "1 hr" },
  { id: "emergency", label: "Emergency Visit", duration: "ASAP" },
  { id: "consult", label: "New Patient Consult", duration: "30 min" },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIMES = ["9:00 AM", "11:30 AM", "1:00 PM", "3:30 PM", "5:00 PM"];

const FAQ = [
  { keys: ["hour", "open", "close", "time"], a: "We're open Mon–Fri 8am–6pm, and Saturdays 9am–2pm. Closed Sundays." },
  { keys: ["insurance", "cover", "plan"], a: "We accept most major insurance plans, including Delta Dental, Cigna, and Aetna. Bring your card to your first visit and we'll verify coverage for you." },
  { keys: ["price", "cost", "much", "fee"], a: "A standard cleaning & checkup runs $120–$160 before insurance. Whitening starts at $250. Emergency visits are quoted after a quick look." },
  { keys: ["park", "location", "address", "where"], a: "We're at 214 Maple Ave, right next to the Maple Ave Post Office. Free parking is available in the lot behind the building." },
  { keys: ["emergency", "pain", "urgent", "hurt"], a: "If it's urgent, we hold same-day emergency slots every day. Tell me a bit about what's going on and I can get you in today." },
  { keys: ["kid", "child", "pediatric"], a: "Yes — we see patients of all ages, including kids as young as 3. We keep pediatric visits short and low-stress." },
];

function matchFAQ(text) {
  const t = text.toLowerCase();
  for (const f of FAQ) {
    if (f.keys.some((k) => t.includes(k))) return f.a;
  }
  return null;
}

const DAY_MAP = {
  monday: "Mon", mon: "Mon",
  tuesday: "Tue", tue: "Tue", tues: "Tue",
  wednesday: "Wed", wed: "Wed",
  thursday: "Thu", thu: "Thu", thurs: "Thu",
  friday: "Fri", fri: "Fri",
  saturday: "Sat", sat: "Sat",
};

const BOOKING_WORDS = ["book", "appointment", "schedule", "reserve", "come in", "get me in", "set up", "slot"];

function parseDay(text) {
  const t = text.toLowerCase();
  for (const key of Object.keys(DAY_MAP)) {
    if (new RegExp(`\\b${key}\\b`, "i").test(t)) return DAY_MAP[key];
  }
  return null;
}

function parseTime(text) {
  const m = text.match(/(\d{1,2})(:(\d{2}))?\s*(am|pm)/i);
  if (!m) return null;
  const hour = parseInt(m[1], 10);
  const min = m[3] || "00";
  const mer = m[4].toUpperCase();
  return `${hour}:${min} ${mer}`;
}

function parseService(text) {
  const t = text.toLowerCase();
  if (/clean|checkup|check-up/.test(t)) return SERVICES[0].label;
  if (/whiten/.test(t)) return SERVICES[1].label;
  if (/emergenc|urgent|pain|hurt/.test(t)) return SERVICES[2].label;
  if (/consult|new patient/.test(t)) return SERVICES[3].label;
  return null;
}

function hasBookingIntent(text) {
  const t = text.toLowerCase();
  return BOOKING_WORDS.some((w) => t.includes(w));
}

// ---- Chat message bubble ----
function Bubble({ from, children }) {
  const isBot = from === "bot";
  return (
    <div
      style={{
        display: "flex",
        justifyContent: isBot ? "flex-start" : "flex-end",
        marginBottom: 10,
      }}
    >
      <div
        style={{
          maxWidth: "80%",
          padding: "10px 14px",
          borderRadius: isBot ? "4px 16px 16px 16px" : "16px 4px 16px 16px",
          background: isBot ? "#E4EFE9" : "#2F7A66",
          color: isBot ? "#14261F" : "#ffffff",
          fontSize: 14.5,
          lineHeight: 1.45,
          fontFamily: "'Inter', sans-serif",
          whiteSpace: "pre-wrap",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function QuickReplies({ options, onPick }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14, marginTop: 2 }}>
      {options.map((o) => (
        <button
          key={o.id || o}
          onClick={() => onPick(o)}
          style={{
            border: "1.5px solid #2F7A66",
            background: "#ffffff",
            color: "#2F7A66",
            borderRadius: 999,
            padding: "7px 14px",
            fontSize: 13.5,
            fontFamily: "'Inter', sans-serif",
            fontWeight: 600,
            cursor: "pointer",
            transition: "all .15s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#2F7A66";
            e.currentTarget.style.color = "#fff";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "#ffffff";
            e.currentTarget.style.color = "#2F7A66";
          }}
        >
          {o.label || o}
        </button>
      ))}
    </div>
  );
}

function TypingDots() {
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 10 }}>
      <div
        style={{
          background: "#E4EFE9",
          borderRadius: "4px 16px 16px 16px",
          padding: "12px 16px",
          display: "flex",
          gap: 4,
        }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "#2F7A66",
              opacity: 0.5,
              animation: `typingBounce 1.1s ${i * 0.15}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function DentalChatDemo() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [stage, setStage] = useState("menu"); // menu | book:service | book:day | book:time | book:confirm | ask | done
  const [draftBooking, setDraftBooking] = useState({});
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);
  const inited = useRef(false);

  useEffect(() => {
    if (open && !inited.current) {
      inited.current = true;
      pushBot(
        "Hi! I'm the Bright Smile Dental assistant. I can answer questions or book you an appointment — what would you like to do?",
        "menu"
      );
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typing]);

  function pushBot(text, nextStage) {
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { from: "bot", text }]);
      if (nextStage) setStage(nextStage);
    }, 550 + Math.random() * 350);
  }

  function pushUser(text) {
    setMessages((m) => [...m, { from: "user", text }]);
  }

  function handleMenuPick(choice) {
    pushUser(choice.label);
    if (choice.id === "book") {
      setDraftBooking({});
      askNext({});
    } else if (choice.id === "ask") {
      pushBot("Sure, ask away — hours, pricing, insurance, parking, anything.", "ask");
    } else if (choice.id === "hours") {
      pushBot(
        "Mon–Fri: 8am–6pm\nSat: 9am–2pm\nSun: Closed\n\n214 Maple Ave, next to the post office. Free parking out back.",
        "menu"
      );
    }
  }

  // Given whatever's known so far, ask for the next missing piece — or show
  // the confirmation card once service + day + time are all filled in.
  function askNext(booking) {
    if (!booking.service) {
      const known = [booking.day, booking.time].filter(Boolean).join(" at ");
      pushBot((known ? `Got it — ${known}. ` : "") + "Which service do you need?", "book:service");
    } else if (!booking.day) {
      pushBot(`Got it — ${booking.service}${booking.time ? ` at ${booking.time}` : ""}. What day works best?`, "book:day");
    } else if (!booking.time) {
      pushBot(`Here's what's open on ${booking.day}:`, "book:time");
    } else {
      showConfirmation(booking);
    }
  }

  function showConfirmation(booking) {
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [
        ...m,
        { from: "bot", confirmCard: { service: booking.service, day: booking.day, time: booking.time } },
      ]);
      setStage("done");
    }, 700);
  }

  function handleServicePick(svc) {
    pushUser(svc.label);
    const updated = { ...draftBooking, service: svc.label };
    setDraftBooking(updated);
    askNext(updated);
  }

  function handleDayPick(day) {
    pushUser(day);
    const updated = { ...draftBooking, day };
    setDraftBooking(updated);
    askNext(updated);
  }

  function handleTimePick(time) {
    pushUser(time);
    const updated = { ...draftBooking, time };
    setDraftBooking(updated);
    askNext(updated);
  }

  function handleFreeText(e) {
    if (e && e.preventDefault) e.preventDefault();
    const text = input.trim();
    if (!text) return;
    pushUser(text);
    setInput("");

    const parsedDay = parseDay(text);
    const parsedTime = parseTime(text);
    const parsedService = parseService(text);
    const foundSomething = parsedDay || parsedTime || parsedService;

    // Already mid-booking-flow: treat free text as the answer to whatever's being asked.
    if (stage.startsWith("book:")) {
      if (foundSomething) {
        const updated = { ...draftBooking };
        if (parsedService) updated.service = parsedService;
        if (parsedDay) updated.day = parsedDay;
        if (parsedTime) updated.time = parsedTime;
        setDraftBooking(updated);
        askNext(updated);
      } else {
        pushBot("I didn't quite catch that — you can also just tap one of the options above.");
      }
      return;
    }

    // Not mid-flow: if this reads like a booking request, start (or resume) the booking flow.
    if (hasBookingIntent(text) || foundSomething) {
      const updated = { ...draftBooking };
      if (parsedService) updated.service = parsedService;
      if (parsedDay) updated.day = parsedDay;
      if (parsedTime) updated.time = parsedTime;
      setDraftBooking(updated);
      askNext(updated);
      return;
    }

    const answer = matchFAQ(text);
    if (answer) {
      pushBot(answer + "\n\nAnything else, or want to book an appointment?", "menu");
    } else {
      pushBot(
        "Good question — I'll pass that to the front desk and they'll follow up shortly. Want me to book you a slot in the meantime?",
        "menu"
      );
    }
  }

  function resetDemo() {
    setMessages([]);
    setDraftBooking({});
    setStage("menu");
    inited.current = false;
    setTimeout(() => {
      inited.current = true;
      pushBot(
        "Hi! I'm the Bright Smile Dental assistant. I can answer questions or book you an appointment — what would you like to do?",
        "menu"
      );
    }, 50);
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#F0F5F2",
        fontFamily: "'Inter', sans-serif",
        color: "#14261F",
        position: "relative",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap');
        @keyframes typingBounce {
          0%, 60%, 100% { transform: translateY(0); opacity: .4; }
          30% { transform: translateY(-4px); opacity: 1; }
        }
        @keyframes pulseRing {
          0% { box-shadow: 0 0 0 0 rgba(47,122,102,0.35); }
          70% { box-shadow: 0 0 0 14px rgba(47,122,102,0); }
          100% { box-shadow: 0 0 0 0 rgba(47,122,102,0); }
        }
        @keyframes popIn {
          from { opacity: 0; transform: translateY(16px) scale(.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        * { box-sizing: border-box; }

        .site-header {
          flex-wrap: wrap;
          row-gap: 10px;
        }
        .site-nav {
          flex-wrap: wrap;
        }
        @media (max-width: 560px) {
          .site-header {
            padding: 16px 5vw !important;
          }
          .site-brand-text {
            font-size: 16px !important;
          }
          .site-nav {
            gap: 14px !important;
            font-size: 12.5px !important;
          }
        }
        @media (max-width: 380px) {
          .site-nav {
            display: none !important;
          }
        }
      `}</style>

      {/* ---- Fake clinic site ---- */}
      <header
        className="site-header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "20px 6vw",
          borderBottom: "1px solid #D7E3DC",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: "#2F7A66",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontFamily: "'Manrope', sans-serif",
              fontWeight: 800,
              fontSize: 16,
            }}
          >
            +
          </div>
          <span className="site-brand-text" style={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, fontSize: 18 }}>
            Bright Smile Dental
          </span>
        </div>
        <nav className="site-nav" style={{ display: "flex", gap: 28, fontSize: 14, fontWeight: 600, color: "#3E5750" }}>
          <span>Services</span>
          <span>About</span>
          <span>Contact</span>
        </nav>
      </header>

      <section style={{ padding: "8vh 6vw 6vh", maxWidth: 720 }}>
        <div
          style={{
            display: "inline-block",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 1.2,
            textTransform: "uppercase",
            color: "#F2934A",
            marginBottom: 14,
          }}
        >
          Now booking new patients
        </div>
        <h1
          style={{
            fontFamily: "'Manrope', sans-serif",
            fontWeight: 800,
            fontSize: "clamp(32px, 5vw, 52px)",
            lineHeight: 1.08,
            margin: "0 0 18px",
            color: "#14261F",
          }}
        >
          Dental care that fits into your actual life.
        </h1>
        <p style={{ fontSize: 16.5, color: "#3E5750", lineHeight: 1.6, marginBottom: 28, maxWidth: 520 }}>
          Cleanings, whitening, and same-day emergency visits — with a front desk that
          answers instantly, even at 11pm. Try the chat in the corner.
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          <div
            style={{
              background: "#2F7A66",
              color: "#fff",
              padding: "12px 22px",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 14.5,
            }}
          >
            Book an appointment
          </div>
          <div
            style={{
              border: "1.5px solid #D7E3DC",
              color: "#14261F",
              padding: "12px 22px",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 14.5,
            }}
          >
            Our services
          </div>
        </div>
      </section>

      <section style={{ padding: "0 6vw 10vh", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 18, maxWidth: 900 }}>
        {SERVICES.map((s) => (
          <div
            key={s.id}
            style={{
              background: "#ffffff",
              border: "1px solid #D7E3DC",
              borderRadius: 14,
              padding: "20px 18px",
            }}
          >
            <div style={{ fontFamily: "'Manrope', sans-serif", fontWeight: 700, fontSize: 15.5, marginBottom: 6 }}>
              {s.label}
            </div>
            <div style={{ fontSize: 13, color: "#6C8079" }}>{s.duration}</div>
          </div>
        ))}
      </section>

      {/* ---- Chat launcher ---- */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          style={{
            position: "fixed",
            bottom: 26,
            right: 26,
            width: 60,
            height: 60,
            borderRadius: "50%",
            background: "#2F7A66",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: "pulseRing 2.4s infinite",
          }}
          aria-label="Open chat"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 4h16v12H7l-3 3V4z"
              stroke="#fff"
              strokeWidth="1.8"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </button>
      )}

      {/* ---- Chat panel ---- */}
      {open && (
        <div
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            width: 360,
            maxWidth: "92vw",
            height: 520,
            maxHeight: "82vh",
            background: "#ffffff",
            borderRadius: 18,
            boxShadow: "0 20px 50px rgba(20,38,31,0.22)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            animation: "popIn .22s ease",
            border: "1px solid #D7E3DC",
          }}
        >
          <div
            style={{
              background: "#2F7A66",
              color: "#fff",
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontFamily: "'Manrope', sans-serif", fontWeight: 700, fontSize: 14.5 }}>
                Bright Smile Dental
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.85, display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#7CF2C6", display: "inline-block" }} />
                Replies instantly
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{ background: "transparent", border: "none", color: "#fff", fontSize: 18, cursor: "pointer" }}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>

          <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "16px 14px 6px" }}>
            {messages.map((m, i) =>
              m.confirmCard ? (
                <div key={i} style={{ display: "flex", justifyContent: "flex-start", marginBottom: 10 }}>
                  <div
                    style={{
                      background: "#E4EFE9",
                      border: "1px solid #BFDCCF",
                      borderRadius: 14,
                      padding: "14px 16px",
                      maxWidth: "88%",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                      <span style={{ fontSize: 16 }}>✅</span>
                      <span style={{ fontWeight: 700, fontSize: 13.5, fontFamily: "'Manrope', sans-serif" }}>
                        Appointment booked
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: "#14261F", lineHeight: 1.6 }}>
                      {m.confirmCard.service}
                      <br />
                      {m.confirmCard.day} · {m.confirmCard.time}
                    </div>
                    <div style={{ fontSize: 11.5, color: "#5C766E", marginTop: 8 }}>
                      A confirmation text is on its way. Reply here anytime to reschedule.
                    </div>
                  </div>
                </div>
              ) : (
                <Bubble key={i} from={m.from}>
                  {m.text}
                </Bubble>
              )
            )}
            {typing && <TypingDots />}

            {!typing && stage === "menu" && (
              <QuickReplies
                options={[
                  { id: "book", label: "Book an appointment" },
                  { id: "ask", label: "Ask a question" },
                  { id: "hours", label: "Hours & location" },
                ]}
                onPick={handleMenuPick}
              />
            )}
            {!typing && stage === "book:service" && (
              <QuickReplies options={SERVICES} onPick={handleServicePick} />
            )}
            {!typing && stage === "book:day" && (
              <QuickReplies options={DAYS} onPick={handleDayPick} />
            )}
            {!typing && stage === "book:time" && (
              <QuickReplies options={TIMES} onPick={handleTimePick} />
            )}
            {!typing && stage === "done" && (
              <QuickReplies
                options={[{ id: "restart", label: "Start over" }]}
                onPick={resetDemo}
              />
            )}
          </div>

          <div
            style={{
              borderTop: "1px solid #E4EFE9",
              padding: 10,
              display: "flex",
              gap: 8,
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleFreeText(e);
              }}
              placeholder="Type a question…"
              style={{
                flex: 1,
                border: "1px solid #D7E3DC",
                borderRadius: 10,
                padding: "9px 12px",
                fontSize: 13.5,
                fontFamily: "'Inter', sans-serif",
                outline: "none",
              }}
            />
            <button
              type="button"
              onClick={handleFreeText}
              style={{
                background: "#F2934A",
                border: "none",
                color: "#fff",
                borderRadius: 10,
                padding: "0 16px",
                fontWeight: 700,
                fontSize: 13.5,
                cursor: "pointer",
              }}
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
