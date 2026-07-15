import { useSearchParams, useNavigate } from 'react-router-dom';

const STEPS = ['风格分析', '文案生成', '主视觉海报', '单品海报', '探店视频', '促销短片', '配音合成'];

export default function GeneratingPage() {
  const [params] = useSearchParams();
  const demo = params.get('demo') === '1';
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 text-center">
      <h1 className="text-2xl font-bold mb-2">AI 正在生成素材</h1>
      <p className="text-gray-500 mb-10">请稍候，多个素材正在并行产出。</p>

      <div className="mx-auto w-40 h-40 rounded-full border-8 border-gray-100 border-t-brand animate-spin" />

      <ul className="mt-10 space-y-3 text-left max-w-md mx-auto">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className="flex items-center justify-between rounded-lg bg-white px-4 py-3 text-sm shadow-sm"
          >
            <span>{s}</span>
            <span className={i === 0 ? 'text-brand' : 'text-gray-300'}>
              {i === 0 ? '已完成' : '等待中'}
            </span>
          </li>
        ))}
      </ul>

      {demo ? (
        <div className="mt-10">
          <p className="text-sm text-amber-600 mb-4 bg-amber-50 rounded-lg px-3 py-2 inline-block">
            演示模式：真实生成链路将在 I-3 迭代接入。先看看示例素材长什么样。
          </p>
          <div>
            <button
              onClick={() => navigate('/results?demo=1')}
              className="rounded-xl bg-brand text-white px-6 py-3 font-medium hover:bg-brand/90 transition"
            >
              查看示例素材
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-10 text-gray-400 text-sm">生成链路（I-3 接入）中……</p>
      )}
    </div>
  );
}
