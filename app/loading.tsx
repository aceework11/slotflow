import { SkeletonRows } from "@/components/states";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-2">
        <div className="skeleton h-7 w-52" />
        <div className="skeleton h-4 w-full max-w-xl" />
      </div>
      <SkeletonRows rows={6} />
    </main>
  );
}
