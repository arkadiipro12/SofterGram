const MessageSkeleton = () => (
  <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
    {Array.from({ length: 6 }).map((_, index) => (
      <div key={index} className={"flex " + (index % 2 === 0 ? "justify-start" : "justify-end")}>
        <div className="h-14 w-48 animate-pulse rounded-xl bg-base-300/70" />
      </div>
    ))}
  </div>
);
export default MessageSkeleton;
