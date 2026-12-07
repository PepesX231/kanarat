"use client";

import { useEffect, useRef, useState } from "react";
import { bestScores, course, makeQuiz, saveBest, SUBJECTS, type QuizItem, type SubjectId, type Unit } from "@/lib/learn";
import { C, Card, Hero, Pile3D, Shapes, SubjectIcon, SUBJECT } from "./art";
import { Icon } from "./ink";

const SPEEDS = [
  { id: "chill", label: "ชิล ไม่จับเวลา", sec: 0 },
  { id: "normal", label: "ปกติ 45 วิ/ข้อ", sec: 45 },
  { id: "fast", label: "สปีด 20 วิ/ข้อ", sec: 20 },
] as const;
type Speed = (typeof SPEEDS)[number];

/** เทอมตามปฏิทินโรงเรียนไทย: พ.ค.–ต.ค. = เทอม 1, พ.ย.–มี.ค. = เทอม 2 */
function currentTerm(): 1 | 2 {
  const m = new Date().getMonth() + 1;
  return m >= 5 && m <= 10 ? 1 : 2;
}

type Screen = { kind: "pick" } | { kind: "lesson"; unit: Unit } | { kind: "quiz"; unit: Unit; speed: Speed } | { kind: "result"; unit: Unit; speed: Speed; answers: Answer[]; ms: number };
type Answer = { item: QuizItem; picked: string | null };

/** หน้าเรียน: เลือกชั้น เทอม วิชา หน่วย → อ่านสรุป → ควิซ 10 ข้อจับเวลา (สุ่มใหม่ทุกครั้ง) */
export default function LearnView({ defaultGrade }: { defaultGrade: number | null }) {
  const [grade, setGrade] = useState(defaultGrade ?? 1);
  const [term, setTerm] = useState<1 | 2>(currentTerm);
  const [subject, setSubject] = useState<SubjectId>("math");
  const [screen, setScreen] = useState<Screen>({ kind: "pick" });
  const [best, setBest] = useState<Record<string, number>>({});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- อ่านคะแนนที่เก็บในเครื่องหลังเปิดหน้า
    setBest(bestScores());
  }, [screen.kind]);

  const c = course(subject, grade, term);
  const color = SUBJECT[subject].color;

  if (screen.kind === "lesson") return <Lesson unit={screen.unit} subject={subject} grade={grade} best={best[screen.unit.id]} onBack={() => setScreen({ kind: "pick" })} onStart={(speed) => setScreen({ kind: "quiz", unit: screen.unit, speed })} />;
  if (screen.kind === "quiz")
    return (
      <Quiz
        key={screen.unit.id + screen.speed.id}
        unit={screen.unit}
        subject={subject}
        grade={grade}
        speed={screen.speed}
        onQuit={() => setScreen({ kind: "lesson", unit: screen.unit })}
        onDone={(answers, ms) => {
          saveBest(screen.unit.id, answers.filter((a) => a.picked === a.item.a).length);
          setScreen({ kind: "result", unit: screen.unit, speed: screen.speed, answers, ms });
        }}
      />
    );
  if (screen.kind === "result")
    return <Result {...screen} subject={subject} onRetry={() => setScreen({ kind: "quiz", unit: screen.unit, speed: screen.speed })} onBack={() => setScreen({ kind: "lesson", unit: screen.unit })} />;

  return (
    <div className="flex flex-col gap-5">
      <Hero title="ห้องเรียน" color={C.lime} art={<Pile3D items={["math", "sci", "social"]} />} />

      <div className="grid grid-cols-6 gap-1 rounded-full bg-white p-1">
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <button key={g} onClick={() => setGrade(g)} className={`press h-11 rounded-full text-sm font-bold ${grade === g ? "bg-[#141414] text-white" : "text-black/70"}`}>
            ม.{g}
          </button>
        ))}
      </div>
      <div className="-mt-2 grid grid-cols-2 gap-1 rounded-full bg-white p-1">
        {([1, 2] as const).map((t) => (
          <button key={t} onClick={() => setTerm(t)} className={`press h-10 rounded-full text-sm font-semibold ${term === t ? "bg-[#141414] text-white" : "text-black/70"}`}>
            เทอม {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {SUBJECTS.map((s) => {
          const on = s.id === subject;
          return (
            <button
              key={s.id}
              onClick={() => setSubject(s.id)}
              aria-pressed={on}
              className={`press flex flex-col items-center gap-1.5 rounded-[20px] px-1 py-2.5 transition-colors ${on ? "ring-[3px] ring-[#141414]" : ""}`}
              style={{ background: on ? SUBJECT[s.art].soft : "#fff" }}
            >
              <SubjectIcon k={s.art} className="h-10 w-10" />
              <span className="text-center text-[11px] font-bold leading-tight">{s.name}</span>
            </button>
          );
        })}
      </div>

      <section>
        <h2 className="mb-3 px-1 font-hand text-[1.6rem] font-bold leading-none">
          {SUBJECTS.find((s) => s.id === subject)?.name} ม.{grade} เทอม {term}
        </h2>
        {!c ? (
          <p className="rounded-3xl bg-white p-5 text-sm">ยังไม่มีบทเรียนของเทอมนี้</p>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {c.units.map((u, i) => (
              <li key={u.id}>
                <button
                  onClick={() => setScreen({ kind: "lesson", unit: u })}
                  className="flex w-full items-center gap-3 rounded-[22px] bg-white p-3 text-left"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-hand text-2xl font-bold" style={{ background: color }}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-snug">{u.title}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      <span className="rounded-full bg-[#EDF2DF] px-2 py-0.5 text-[11px] font-semibold">{u.points.length} หัวข้อ</span>
                      {u.gen && <span className="rounded-full bg-[#EDF2DF] px-2 py-0.5 text-[11px] font-semibold">โจทย์สุ่มใหม่ทุกครั้ง</span>}
                    </span>
                  </span>
                  {best[u.id] !== undefined ? (
                    <span className="flex shrink-0 flex-col items-center rounded-xl bg-black px-2 py-1 text-white">
                      <span className="text-[9px] leading-none text-white/60">ดีสุด</span>
                      <b className="text-sm leading-tight">{best[u.id]}/10</b>
                    </span>
                  ) : (
                    <Icon name="next" size={18} />
                  )}
                </button>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-4 px-1 text-xs leading-relaxed text-black/50">
          {subject === "math" || subject === "sci"
            ? "ม.1–ม.3 เรียงหน่วยตามหนังสือเรียน สสวท. (หลักสูตร 2560) เล่ม 1 = เทอม 1 เล่ม 2 = เทอม 2 ส่วน ม.4–ม.6 เป็นหน่วยหลักของรายวิชาพื้นฐาน ลำดับอาจต่างจากที่ครูสอน"
            : "จัดตามหัวข้อหลักที่หลักสูตรแกนกลางกำหนดในชั้นนั้น หนังสือและลำดับของแต่ละโรงเรียนอาจต่างกัน"}{" "}
          ใช้ทบทวนเท่านั้น ยึดเนื้อหาที่ครูสอนเป็นหลัก
        </p>
      </section>
    </div>
  );
}

function BackBar({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <button onClick={onBack} className="flex h-10 items-center gap-1.5 self-start rounded-full bg-white pl-2 pr-4 text-sm font-semibold">
      <Icon name="back" size={18} />
      {label}
    </button>
  );
}

function Lesson({ unit, subject, grade, best, onBack, onStart }: { unit: Unit; subject: SubjectId; grade: number; best?: number; onBack: () => void; onStart: (s: Speed) => void }) {
  const [speed, setSpeed] = useState<Speed>(SPEEDS[1]);
  const art = SUBJECTS.find((s) => s.id === subject)!.art;
  return (
    <div className="flex flex-col gap-4">
      <BackBar onBack={onBack} label="บทเรียนทั้งหมด" />
      <Card color={SUBJECT[art].color} className="rise min-h-[150px] p-5 pr-[30%]">
        <div className="flex gap-1.5">
          <span className="rounded-full bg-[#141414] px-3 py-1 text-xs font-semibold text-white">ม.{grade}</span>
          <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold">{SUBJECTS.find((s) => s.id === subject)?.name}</span>
        </div>
        <h1 className="relative mt-3 font-hand text-[2rem] font-bold leading-[1.15]">{unit.title}</h1>
        <span className="pointer-events-none absolute right-4 top-4 flex h-[76px] w-[76px] items-center justify-center rounded-[22px] bg-white">
          <SubjectIcon k={art} className="h-12 w-12" />
        </span>
      </Card>

      <ol className="flex flex-col gap-2.5">
        {unit.points.map((pt, i) => (
          <li key={i} className="flex gap-3 rounded-[20px] bg-white p-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141414] font-hand text-lg font-bold text-white">
              {i + 1}
            </span>
            <p className="pt-0.5 text-[15px] leading-relaxed">{pt}</p>
          </li>
        ))}
      </ol>

      {unit.example && (
        <div className="rounded-[22px] bg-[#FCE7B5] p-4">
          <p className="text-xs font-bold text-black/60">ตัวอย่าง</p>
          <p className="mt-1 text-lg font-bold">{unit.example.q}</p>
          <ol className="mt-2 flex flex-col gap-1">
            {unit.example.steps.map((s, i) => (
              <li key={i} className="text-[15px]">
                <b>ขั้น {i + 1}</b> {s}
              </li>
            ))}
          </ol>
        </div>
      )}

      <Card color="#fff" className="p-4">
        <p className="font-bold">ลองควิซ 10 ข้อ{best !== undefined && <span className="ml-2 text-sm font-normal text-black/55">ดีสุด {best}/10</span>}</p>
        <div className="mt-3 flex flex-col gap-1.5">
          {SPEEDS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSpeed(s)}
              className={`press flex h-12 items-center gap-2 rounded-2xl px-3.5 text-left text-sm font-semibold ${speed.id === s.id ? "bg-[#141414] text-white" : "bg-[#EDF2DF]"}`}
            >
              <Icon name={s.sec ? "timer" : "clock"} size={18} />
              {s.label}
            </button>
          ))}
        </div>
        <button onClick={() => onStart(speed)} className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-coral text-lg font-bold">
          <Icon name="play" size={20} /> เริ่มควิซ
        </button>
      </Card>
    </div>
  );
}

/** วงแหวนนับถอยหลัง */
function Ring({ left, total }: { left: number; total: number }) {
  const r = 24;
  const len = 2 * Math.PI * r;
  const frac = total ? Math.max(0, left / total) : 1;
  const urgent = total > 0 && left <= 5;
  return (
    <div className={`relative h-16 w-16 shrink-0 ${urgent ? "animate-pulse" : ""}`}>
      <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="30" cy="30" r={r} fill="#fff" stroke="#fff" strokeWidth="7" />
        <circle cx="30" cy="30" r={r} fill="none" stroke={urgent ? "#E5432F" : left / total < 0.5 ? "#F4B400" : "#2FB36D"} strokeWidth="7" strokeDasharray={len} strokeDashoffset={len * (1 - frac)} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-black tabular-nums">{total ? Math.ceil(left) : "∞"}</span>
    </div>
  );
}

function fmtMs(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Quiz({ unit, subject, grade, speed, onQuit, onDone }: { unit: Unit; subject: SubjectId; grade: number; speed: Speed; onQuit: () => void; onDone: (a: Answer[], ms: number) => void }) {
  const [items] = useState(() => makeQuiz(subject, grade, unit.id));
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [picked, setPicked] = useState<string | null | undefined>(undefined); // undefined = ยังไม่ตอบ, null = หมดเวลา
  const [left, setLeft] = useState<number>(speed.sec);
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(0);
  const qStart = useRef(0);

  const item = items[i];
  const answered = picked !== undefined;

  // นาฬิกา: เวลารวม + นับถอยหลังของข้อนี้
  useEffect(() => {
    if (!start.current) start.current = performance.now();
    if (answered) return; // ตอบแล้ว หยุดนับถอยหลัง
    qStart.current = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      setElapsed(now - start.current);
      if (speed.sec) setLeft(Math.max(0, speed.sec - (now - qStart.current) / 1000));
    }, 100);
    return () => clearInterval(id);
  }, [i, speed.sec, answered]);

  useEffect(() => {
    if (speed.sec && left <= 0 && !answered) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- หมดเวลา = ตอบไม่ทัน
      setPicked(null);
    }
  }, [left, answered, speed.sec]);

  if (!item) return <p className="p-5">ยังไม่มีข้อสอบของหน่วยนี้</p>;

  const choose = (c: string) => {
    if (answered) return;
    setPicked(c);
  };
  const next = () => {
    const all = [...answers, { item, picked: picked ?? null }];
    if (i + 1 >= items.length) return onDone(all, performance.now() - start.current);
    setAnswers(all);
    setPicked(undefined);
    setLeft(speed.sec);
    setI(i + 1);
  };
  const right = picked === item.a;
  const LETTERS = ["ก", "ข", "ค", "ง"];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <BackBar onBack={onQuit} label="ออก" />
        <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold tabular-nums">
          <Icon name="clock" size={16} /> {fmtMs(elapsed)}
        </span>
      </div>

      <div className="flex gap-1" aria-label={`ข้อ ${i + 1} จาก ${items.length}`}>
        {items.map((_, k) => {
          const a = answers[k];
          const bg = k < answers.length ? (a.picked === a.item.a ? "#2FB36D" : "#E5432F") : k === i ? "#000" : "#fff";
          return <i key={k} className="h-3 flex-1 rounded-full" style={{ background: bg }} />;
        })}
      </div>

      <Card color={SUBJECT[SUBJECTS.find((s) => s.id === subject)!.art].color} className="p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap gap-1.5 text-xs font-bold">
              <span className="rounded-full bg-[#141414] px-2.5 py-0.5 text-white tabular-nums">
                ข้อ {i + 1}/{items.length}
              </span>
              <span className="rounded-full bg-white/70 px-2.5 py-0.5">{item.unit}</span>
            </p>
            <p className="mt-1.5 text-xl font-bold leading-snug">{item.q}</p>
          </div>
          <Ring left={left} total={speed.sec} />
        </div>
      </Card>

      <div className="flex flex-col gap-2.5">
        {item.choices.map((c, k) => {
          const isRight = c === item.a;
          const isPicked = c === picked;
          let style = "bg-white";
          if (answered && isRight) style = "bg-[#7DDC8B]";
          else if (answered && isPicked) style = "bg-[#FF8E80]";
          else if (answered) style = "bg-white opacity-50";
          return (
            <button
              key={c}
              onClick={() => choose(c)}
              disabled={answered}
              className={`flex min-h-14 items-center gap-3 rounded-[20px] p-3 text-left text-[16px] font-semibold transition-transform enabled:active:shadow-none ${style}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold">{LETTERS[k]}</span>
              <span className="flex-1">{c}</span>
              {answered && isRight && <Icon name="check" size={22} />}
              {answered && isPicked && !isRight && <Icon name="close" size={20} />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={`rounded-[22px] p-4 ${right ? "bg-[#C9F2D2]" : "bg-[#FFE0DB]"}`}>
          <p className="text-lg font-bold">{right ? "ถูกต้อง!" : picked === null ? "หมดเวลา" : "ยังไม่ใช่"}</p>
          {!right && <p className="mt-0.5 font-semibold">คำตอบคือ {item.a}</p>}
          {item.why && <p className="mt-1 text-[15px] leading-relaxed">{item.why}</p>}
          <button onClick={next} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black font-bold text-white">
            {i + 1 >= items.length ? "ดูผล" : "ข้อต่อไป"} <Icon name="next" size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

function Result({ unit, answers, ms, speed, subject, onRetry, onBack }: { unit: Unit; answers: Answer[]; ms: number; speed: Speed; subject: SubjectId; onRetry: () => void; onBack: () => void }) {
  const score = answers.filter((a) => a.picked === a.item.a).length;
  const wrong = answers.filter((a) => a.picked !== a.item.a);
  const great = score >= 8;
  const art = SUBJECTS.find((s) => s.id === subject)!.art;
  return (
    <div className="flex flex-col gap-4">
      <Card color={score >= 5 ? C.lime : C.white} className="rise p-5">
        <Shapes variant={great ? 3 : 0} className="pointer-events-none absolute -right-3 -top-3 w-36" />
        <p className="relative pr-28 text-sm font-bold">{unit.title}</p>
        <p className="relative mt-2 font-hand text-[4.5rem] font-bold leading-none tabular-nums">
          {score}
          <span className="text-3xl text-black/50">/10</span>
        </p>
        <div className="relative mt-3 flex gap-1" aria-hidden>
          {answers.map((a, k) => (
            <i key={k} className="h-3 flex-1 rounded-full" style={{ background: a.picked === a.item.a ? C.ink : "rgba(255,255,255,.6)" }} />
          ))}
        </div>
        <p className="relative mt-3 text-lg font-bold">{great ? "เก่งมาก!" : score >= 5 ? "ผ่าน ลองอีกรอบให้ได้ 8+" : "ทบทวนสรุปแล้วลองใหม่นะ"}</p>
        <div className="relative mt-2 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] px-3 py-1 text-xs font-semibold text-white">
            <Icon name="clock" size={14} /> {fmtMs(ms)}
          </span>
          <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold">{speed.label}</span>
        </div>
      </Card>

      <div className="flex gap-2">
        <button onClick={onRetry} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-coral font-bold">
          <Icon name="swap" size={18} /> ควิซใหม่ (ข้อใหม่)
        </button>
        <button onClick={onBack} className="flex h-14 items-center justify-center rounded-full bg-white px-5 font-bold">
          สรุป
        </button>
      </div>

      {wrong.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 font-hand font-bold text-2xl">ข้อที่พลาด</h2>
          <ol className="flex flex-col gap-2.5">
            {wrong.map((a, k) => (
              <li key={k} className="rounded-[20px] bg-white p-3.5">
                <p className="font-semibold">{a.item.q}</p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-sm">
                  <span className="rounded-full bg-[#FFE0DB] px-2.5 py-0.5 text-[#B3261E]">ตอบ {a.picked ?? "หมดเวลา"}</span>
                  <b className="rounded-full bg-[#CDEBDD] px-2.5 py-0.5">เฉลย {a.item.a}</b>
                </div>
                {a.item.why && <p className="mt-1 text-sm text-black/60">{a.item.why}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
