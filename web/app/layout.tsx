import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: {
    default: "职途智选 · 证据驱动的职业探索",
    template: "%s · 职途智选",
  },
  description:
    "不直接问你适合什么职业。通过情景选择、动态追问、证据画像与真实微型任务，帮助大学生逐步认识自己、探索职业方向。",
  keywords: ["职业探索", "生涯规划", "情景判断测验", "大学生", "AI Agent"],
};

export const viewport: Viewport = {
  themeColor: "#f2eee4",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
