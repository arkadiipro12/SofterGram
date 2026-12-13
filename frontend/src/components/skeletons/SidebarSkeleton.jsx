const SidebarSkeleton = () => (
  <div className="tg-contact-list">
    {Array.from({ length: 8 }).map((_, index) => (
      <div key={index} className="flex items-center gap-3 p-3">
        <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-base-300" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-2/3 animate-pulse rounded bg-base-300" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-base-200" />
        </div>
      </div>
    ))}
  </div>
);

export default SidebarSkeleton;
