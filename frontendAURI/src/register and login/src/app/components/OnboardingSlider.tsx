import { useState } from "react";
import { useNavigate } from "react-router";

const SANS_FONT = "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const SERIF_FONT = "'Georgia', 'Playfair Display', 'Times New Roman', serif";

const slides = [
    {
        id: 0,
        illustration: "briefing",
        title: "Your day, briefed in seconds",
        subtitle:
            "Auri scans your calendar, inbox, and tasks every morning — so you always know what matters most.",
    },
    {
        id: 1,
        illustration: "tasks",
        title: "Tasks that track themselves",
        subtitle:
            "Priorities auto-ranked, deadlines flagged, and progress tracked — without you lifting a finger.",
    },
    {
        id: 2,
        illustration: "team",
        title: "Lead your team with clarity",
        subtitle:
            "Delegate tasks, track team workloads, and get AI-generated weekly reports — all in one place.",
    },
];

const BriefingIllustration = () => (
    <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", padding: "0 24px" }}>
        {/* Subtle ambient amber glow behind card */}
        <div
            style={{
                position: "absolute",
                width: 240,
                height: 240,
                borderRadius: "50%",
                background: "radial-gradient(circle, rgba(217, 93, 36, 0.16) 0%, rgba(217, 93, 36, 0.04) 50%, transparent 72%)",
                pointerEvents: "none",
            }}
        />
        {/* Centered glassmorphism Morning Briefing preview card */}
        <div
            style={{
                position: "relative",
                width: "100%",
                maxWidth: 320,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 16,
                padding: "20px 18px",
                borderRadius: 20,
                background: "rgba(255, 255, 255, 0.04)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                boxShadow: "0 16px 40px rgba(0, 0, 0, 0.28)",
            }}
        >
            <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#D95D24", display: "inline-block" }} />
                    <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#94A3B8" }}>
                        Morning Briefing
                    </span>
                </div>
                <span style={{ fontSize: 11, color: "#64748B", fontWeight: 500 }}>Today</span>
            </div>

            <div
                style={{
                    width: 68,
                    height: 68,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(217, 93, 36, 0.14)",
                    border: "1.5px solid rgba(217, 93, 36, 0.4)",
                    boxShadow: "0 0 28px rgba(217, 93, 36, 0.18)",
                }}
            >
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#D95D24" strokeWidth="1.6">
                    <rect x="4" y="4" width="16" height="16" rx="3" />
                    <circle cx="12" cy="12" r="3" />
                    <line x1="12" y1="4" x2="12" y2="7" />
                    <line x1="12" y1="17" x2="12" y2="20" />
                    <line x1="4" y1="12" x2="7" y2="12" />
                    <line x1="17" y1="12" x2="20" y2="12" />
                </svg>
            </div>

            <div style={{ width: "100%", display: "flex", gap: 8 }}>
                {[
                    { label: "Meetings", value: "3" },
                    { label: "Emails", value: "12" },
                    { label: "Tasks", value: "4" },
                ].map((s) => (
                    <div
                        key={s.label}
                        style={{
                            flex: 1,
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            borderRadius: 10,
                            padding: "8px 10px",
                            background: "rgba(255, 255, 255, 0.05)",
                            border: "1px solid rgba(255, 255, 255, 0.07)",
                        }}
                    >
                        <span style={{ fontSize: 11, color: "#94A3B8" }}>{s.label}</span>
                        <span style={{ fontSize: 12, color: "#F1F5F9", fontWeight: 600, marginLeft: "auto" }}>{s.value}</span>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const TaskStatusIcon = ({ status }: { status: "done" | "pending" | "urgent" }) => {
    if (status === "done") {
        return (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="9" />
                <path d="M8.5 12.5l2.3 2.3 4.7-5" />
            </svg>
        );
    }
    if (status === "pending") {
        return (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v4.5l3 2" />
            </svg>
        );
    }
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="12.5" />
            <circle cx="12" cy="16" r="0.6" fill="#F87171" />
        </svg>
    );
};

const TasksIllustration = () => {
    const tasks: Array<{ label: string; status: "done" | "pending" | "urgent" }> = [
        { label: "Review Q3 analytics report", status: "done" },
        { label: "Send client proposal by 3 PM", status: "done" },
        { label: "Follow up with design team", status: "pending" },
        { label: "Weekly insight summary", status: "urgent" },
    ];
    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, width: "100%", height: "100%", padding: "0 24px" }}>
            {tasks.map((t) => (
                <div
                    key={t.label}
                    style={{
                        width: "100%",
                        maxWidth: 340,
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        borderRadius: 12,
                        padding: "11px 14px",
                        background: "rgba(255, 255, 255, 0.04)",
                        border: "1px solid rgba(255, 255, 255, 0.07)",
                        color: "#F1F5F9",
                        fontSize: 13,
                        fontWeight: 500,
                    }}
                >
                    <TaskStatusIcon status={t.status} />
                    <span>{t.label}</span>
                </div>
            ))}
        </div>
    );
};

const TeamIllustration = () => {
    const members = [
        { initials: "JD", bg: "rgba(217, 93, 36, 0.22)", color: "#FDBA74" },
        { initials: "MR", bg: "rgba(52, 211, 153, 0.18)", color: "#6EE7B7" },
        { initials: "SK", bg: "rgba(167, 139, 250, 0.18)", color: "#C4B5FD" },
        { initials: "AL", bg: "rgba(96, 165, 250, 0.18)", color: "#93C5FD" },
        { initials: "PK", bg: "rgba(251, 191, 36, 0.18)", color: "#FDE68A" },
    ];
    return (
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, width: "100%", height: "100%" }}>
            {/* Soft radial amber glow behind avatars and center icon */}
            <div
                style={{
                    position: "absolute",
                    width: 260,
                    height: 260,
                    borderRadius: "50%",
                    background: "radial-gradient(circle, rgba(217, 93, 36, 0.22) 0%, rgba(217, 93, 36, 0.07) 45%, transparent 72%)",
                    filter: "blur(8px)",
                    pointerEvents: "none",
                }}
            />
            <div
                style={{
                    position: "absolute",
                    top: 16,
                    right: 20,
                    borderRadius: 999,
                    padding: "4px 11px",
                    fontSize: 12,
                    fontWeight: 500,
                    background: "rgba(217, 93, 36, 0.14)",
                    border: "1px solid rgba(217, 93, 36, 0.3)",
                    color: "#FDBA74",
                }}
            >
                ✦ AI powered
            </div>
            <div style={{ position: "relative", display: "flex", gap: 8, justifyContent: "center" }}>
                {members.map((m) => (
                    <div
                        key={m.initials}
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            fontWeight: 600,
                            background: m.bg,
                            color: m.color,
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                        }}
                    >
                        {m.initials}
                    </div>
                ))}
            </div>
            <div
                style={{
                    position: "relative",
                    width: 72,
                    height: 72,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(217, 93, 36, 0.14)",
                    border: "1.5px solid rgba(217, 93, 36, 0.4)",
                    boxShadow: "0 0 32px rgba(217, 93, 36, 0.18)",
                }}
            >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#D95D24" strokeWidth="1.6">
                    <circle cx="9" cy="7" r="3" />
                    <circle cx="15" cy="7" r="3" />
                    <path d="M3 20c0-4 2.7-7 6-7h6c3.3 0 6 3 6 7" />
                </svg>
            </div>
        </div>
    );
};

export default function OnboardingSlider() {
    const [current, setCurrent] = useState(0);
    const navigate = useNavigate();
    const total = slides.length;

    const goTo = (index: number) => setCurrent(index);

    const handleNext = () => {
        if (current < total - 1) {
            goTo(current + 1);
        } else {
            localStorage.setItem("hasSeenOnboarding", "true");
            navigate("/register");
        }
    };

    const handleSkip = () => {
        localStorage.setItem("hasSeenOnboarding", "true");
        navigate("/login");
    };

    let touchStartX = 0;
    const onTouchStart = (e: React.TouchEvent) => {
        touchStartX = e.touches[0].clientX;
    };
    const onTouchEnd = (e: React.TouchEvent) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (dx < -40 && current < total - 1) goTo(current + 1);
        if (dx > 40 && current > 0) goTo(current - 1);
    };

    const slide = slides[current];

    const renderIllustration = () => {
        if (slide.illustration === "briefing") return <BriefingIllustration />;
        if (slide.illustration === "tasks") return <TasksIllustration />;
        if (slide.illustration === "team") return <TeamIllustration />;
        return null;
    };

    return (
        <div
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100vw",
                height: "100dvh",
                background: "#0E1120",
                fontFamily: SANS_FONT,
                overflow: "hidden",
                position: "fixed",
                top: 0,
                left: 0,
            }}
        >
            {/* Illustration area */}
            <div
                style={{
                    background: "#0E1120",
                    height: "52%",
                    flexShrink: 0,
                    position: "relative",
                }}
            >
                {renderIllustration()}
            </div>

            {/* Copy */}
            <div style={{ padding: "24px 24px 8px" }}>
                <h2
                    style={{
                        color: "#F1F5F9",
                        fontFamily: SERIF_FONT,
                        fontSize: 24,
                        fontWeight: 600,
                        lineHeight: 1.25,
                        letterSpacing: "-0.01em",
                        margin: "0 0 10px 0",
                    }}
                >
                    {slide.title}
                </h2>
                <p
                    style={{
                        color: "#94A3B8",
                        fontFamily: SANS_FONT,
                        fontSize: 14,
                        lineHeight: 1.6,
                        margin: 0,
                    }}
                >
                    {slide.subtitle}
                </p>
            </div>

            {/* Footer */}
            <div style={{ padding: "16px 24px 40px", marginTop: "auto", display: "flex", flexDirection: "column", gap: 16 }}>
                {/* Dots */}
                <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
                    {slides.map((_, i) => (
                        <button
                            key={i}
                            onClick={() => goTo(i)}
                            aria-label={`Go to slide ${i + 1}`}
                            style={{
                                height: 6,
                                width: i === current ? 22 : 6,
                                borderRadius: i === current ? 4 : "50%",
                                background: i === current ? "#D95D24" : "rgba(255, 255, 255, 0.16)",
                                border: "none",
                                transition: "all 0.3s ease",
                                cursor: "pointer",
                                padding: 0,
                            }}
                        />
                    ))}
                </div>

                {/* Nav buttons */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <button
                        onClick={handleSkip}
                        style={{
                            color: "#94A3B8",
                            background: "none",
                            border: "none",
                            fontFamily: SANS_FONT,
                            fontSize: 14,
                            fontWeight: 500,
                            cursor: "pointer",
                        }}
                    >
                        {current === total - 1 ? "Sign in" : "Skip"}
                    </button>
                    <button
                        onClick={handleNext}
                        style={{
                            background: "#D95D24",
                            border: "none",
                            borderRadius: 50,
                            padding: "12px 28px",
                            color: "#FFFFFF",
                            fontFamily: SANS_FONT,
                            fontSize: 14,
                            fontWeight: 600,
                            cursor: "pointer",
                            boxShadow: "0 8px 20px rgba(217, 93, 36, 0.25)",
                        }}
                    >
                        {current === total - 1 ? "Get started" : "Next"}
                    </button>
                </div>
            </div>
        </div>
    );
}
