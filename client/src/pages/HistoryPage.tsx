export default function HistoryPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">历史记录</h1>
      <p className="text-gray-500 mb-6">查看你过往生成的全部素材批次。</p>

      <div className="rounded-2xl bg-white p-12 text-center text-gray-400 shadow-sm">
        <div className="text-4xl mb-3">📭</div>
        还没有生成记录
      </div>

      <p className="mt-8 text-center text-gray-400 text-sm">
        （I-0 占位，I-5 接入历史列表）
      </p>
    </div>
  );
}
