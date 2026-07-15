import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useTaskStore } from '../store/taskStore';
import type { ShopAnalysis } from '@shopai/shared';

const DIRECTIONS = [
  { key: 'recommend', title: '强力推荐', desc: '突出招牌与口碑，直接吸引到店' },
  { key: 'plant', title: '种草引流', desc: '场景化内容，激发分享与打卡' },
  { key: 'tasting', title: '品鉴体验', desc: '强调品质细节，建立信任感' },
];

export default function AnalysisPage() {
  const [params] = useSearchParams();
  const taskId = params.get('taskId');
  const demo = params.get('demo') === '1';
  const navigate = useNavigate();
  const currentTask = useTaskStore((s) => s.currentTask);
  const setTask = useTaskStore((s) => s.setTask);

  const [analysis, setAnalysis] = useState<ShopAnalysis | null>(null);
  const [direction, setDirection] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      let task = currentTask && currentTask.id === taskId ? currentTask : null;
      if (!task && taskId && !demo) {
        try {
          task = await api.getTask(taskId);
        } catch {
          task = null;
        }
      }
      if (active) {
        if (task) {
          setTask(task);
          setAnalysis(task.analysisResult);
        }
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [taskId, currentTask, demo, setTask]);

  const confirm = async () => {
    if (!analysis) return;
    if (!direction) {
      alert('请选择一个营销方向');
      return;
    }
    setSaving(true);
    try {
      if (!demo && taskId) {
        const updated = await api.setDirection(taskId, direction);
        setTask(updated);
      }
      navigate(
        `/generating?taskId=${encodeURIComponent(taskId ?? 'demo')}&dir=${direction}&demo=${
          demo ? 1 : 0
        }`
      );
    } catch {
      navigate(`/generating?taskId=${encodeURIComponent(taskId ?? 'demo')}&dir=${direction}&demo=1`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-gray-400">
        正在分析店铺照片…
      </div>
    );
  }
  if (!analysis) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-gray-400">
        未找到分析结果
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">AI 分析结果</h1>
      <p className="text-gray-500 mb-6">
        AI 已识别你的店铺画像，确认或修改后选择营销方向。
      </p>

      <div className="rounded-2xl bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl"
            style={{ background: analysis.color_palette[0] + '22' }}
          >
            🏪
          </div>
          <div className="flex-1">
            <input
              className="font-semibold text-lg w-full bg-transparent border-b border-transparent focus:border-gray-200 focus:outline-none"
              value={analysis.shop_name}
              onChange={(e) =>
                setAnalysis({ ...analysis, shop_name: e.target.value })
              }
            />
            <div className="text-sm text-gray-400">
              {analysis.category} · {analysis.sub_category}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <Field label="人均消费">
            <input
              className="w-full bg-transparent border-b border-gray-100 focus:border-brand focus:outline-none"
              value={analysis.price_range}
              onChange={(e) =>
                setAnalysis({ ...analysis, price_range: e.target.value })
              }
            />
          </Field>
          <Field label="目标客群">
            <input
              className="w-full bg-transparent border-b border-gray-100 focus:border-brand focus:outline-none"
              value={analysis.target_audience}
              onChange={(e) =>
                setAnalysis({ ...analysis, target_audience: e.target.value })
              }
            />
          </Field>
          <Field label="视觉风格">
            <input
              className="w-full bg-transparent border-b border-gray-100 focus:border-brand focus:outline-none"
              value={analysis.style}
              onChange={(e) => setAnalysis({ ...analysis, style: e.target.value })}
            />
          </Field>
          <Field label="店铺氛围">
            <input
              className="w-full bg-transparent border-b border-gray-100 focus:border-brand focus:outline-none"
              value={analysis.atmosphere}
              onChange={(e) =>
                setAnalysis({ ...analysis, atmosphere: e.target.value })
              }
            />
          </Field>
        </div>

        <div>
          <div className="text-xs text-gray-400 mb-1">配色板</div>
          <div className="flex gap-2">
            {analysis.color_palette.map((c, i) => (
              <div
                key={i}
                className="w-9 h-9 rounded-lg border border-gray-100"
                style={{ background: c }}
                title={c}
              />
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-gray-400 mb-1">主打产品 / 亮点</div>
          <input
            className="w-full bg-transparent border-b border-gray-100 focus:border-brand focus:outline-none text-sm"
            value={analysis.features.join('、')}
            onChange={(e) =>
              setAnalysis({
                ...analysis,
                features: e.target.value.split('、').map((s) => s.trim()).filter(Boolean),
              })
            }
          />
        </div>
      </div>

      <h2 className="text-lg font-semibold mt-8 mb-3">选择营销方向</h2>
      <div className="grid sm:grid-cols-3 gap-3">
        {DIRECTIONS.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => setDirection(d.key)}
            className={`text-left rounded-2xl p-4 border transition ${
              direction === d.key
                ? 'border-brand bg-brand/5 shadow-sm'
                : 'border-gray-200 bg-white hover:border-brand/40'
            }`}
          >
            <div className="font-semibold">{d.title}</div>
            <div className="text-xs text-gray-500 mt-1">{d.desc}</div>
          </button>
        ))}
      </div>

      {demo && (
        <p className="mt-6 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
          演示模式：后端当前不可用，以下为前端 mock 数据。接入数据库与 AI 后将返回真实分析结果。
        </p>
      )}

      <button
        onClick={confirm}
        disabled={saving}
        className="mt-6 w-full rounded-xl bg-brand text-white py-3 font-medium disabled:opacity-60 hover:bg-brand/90 transition"
      >
        {saving ? '正在确认…' : '确认并开始生成全部素材'}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2">
      <div className="text-xs text-gray-400 mb-0.5">{label}</div>
      {children}
    </div>
  );
}
