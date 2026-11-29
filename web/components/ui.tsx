"use client";

import Link from "next/link";
import React from "react";

export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`eyebrow ${className}`}>{children}</div>;
}

export function Pill({
  children,
  tone = "default",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "default" | "teal" | "clay" | "gold" | "danger";
  className?: string;
}) {
  const map = {
    default: "pill",
    teal: "pill pill-teal",
    clay: "pill pill-clay",
    gold: "pill pill-gold",
    danger: "pill pill-danger",
  };
  return <span className={`${map[tone]} ${className}`}>{children}</span>;
}

export function Btn({
  children,
  variant = "solid",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "ghost" | "clay";
  size?: "sm" | "md";
}) {
  const variantClass = variant === "ghost" ? "btn btn-ghost" : variant === "clay" ? "btn btn-clay" : "btn";
  return (
    <button className={`${variantClass} ${size === "sm" ? "btn-sm" : ""} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function LinkBtn({
  href,
  children,
  variant = "solid",
  size = "md",
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "solid" | "ghost" | "clay";
  size?: "sm" | "md";
  className?: string;
}) {
  const variantClass = variant === "ghost" ? "btn btn-ghost" : variant === "clay" ? "btn btn-clay" : "btn";
  return (
    <Link href={href} className={`${variantClass} ${size === "sm" ? "btn-sm" : ""} ${className}`}>
      {children}
    </Link>
  );
}

export function SectionHead({
  index,
  title,
  desc,
  right,
}: {
  index?: string;
  title: string;
  desc?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
      <div>
        {index && <Eyebrow className="mb-2">{index}</Eyebrow>}
        <h2 className="text-[22px] md:text-[26px]">{title}</h2>
        {desc && <p className="text-[13.5px] text-[var(--muted)] mt-1.5 max-w-[640px]">{desc}</p>}
      </div>
      {right}
    </div>
  );
}

export function ScoreBar({ value, color = "var(--teal)" }: { value: number; color?: string }) {
  return (
    <div className="score-bar">
      <span style={{ width: `${Math.max(2, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

export function Ring({
  value,
  size = 84,
  label,
  sub,
}: {
  value: number;
  size?: number;
  label?: string;
  sub?: string;
}) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <div className="inline-flex items-center gap-3">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(23,27,25,.10)" strokeWidth="5" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset .6s ease" }}
        />
        <text
          x="50%"
          y="50%"
          dy="0.35em"
          textAnchor="middle"
          fontFamily="var(--font-mono)"
          fontSize={size * 0.24}
          fill="var(--ink)"
        >
          {value}
        </text>
      </svg>
      {(label || sub) && (
        <div>
          {label && <div className="text-[14px] font-medium">{label}</div>}
          {sub && <div className="text-[12px] text-[var(--muted)]">{sub}</div>}
        </div>
      )}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  unknown: "pill",
  preliminary: "pill pill-gold",
  supported: "pill pill-teal",
  conflict: "pill pill-clay",
  verified: "pill pill-teal",
};

const STATUS_LABEL: Record<string, string> = {
  unknown: "未知",
  preliminary: "初步判断",
  supported: "较多证据支持",
  conflict: "存在冲突",
  verified: "已由真实任务验证",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={STATUS_STYLE[status] ?? "pill"}>{STATUS_LABEL[status] ?? status}</span>;
}

export function Empty({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card-flat px-6 py-10 text-center">
      <div className="text-[15px] font-medium mb-1">{title}</div>
      {desc && <p className="text-[13px] text-[var(--muted)] max-w-[440px] mx-auto">{desc}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return <hr className={`rule ${className}`} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1 rounded-[4px] border border-[var(--line-strong)] text-[10px] mono text-[var(--muted)]">
      {children}
    </span>
  );
}

export function ResetButton({
  scope,
  onReset,
  className = "",
}: {
  scope: string;
  onReset: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm ${className}`}
      onClick={() => {
        if (window.confirm(`确定重置${scope}？\n\n此操作会清空你在这一模块填写的数据，且无法撤销。`)) {
          onReset();
        }
      }}
    >
      重置{scope}
    </button>
  );
}
