import Link from "next/link";
import { Eyebrow } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="min-h-[52vh] flex flex-col justify-center items-start">
      <Eyebrow>404 / LOST PATH</Eyebrow>
      <h1 className="serif text-[36px] md:text-[44px] mt-3">这条路径没有被记录。</h1>
      <p className="text-[13.5px] text-[var(--muted)] mt-3 max-w-[520px]">
        可能是一次探索结束后删掉了链接。回到工作台，从当前进度继续。
      </p>
      <div className="flex gap-2 mt-6">
        <Link href="/" className="btn btn-sm">
          回到工作台
        </Link>
        <Link href="/explore" className="btn btn-ghost btn-sm">
          去情景探索
        </Link>
      </div>
    </div>
  );
}
