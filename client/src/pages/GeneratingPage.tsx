import { useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { connectTask, disconnectTask } from '../lib/socket';
import { useTaskStore } from '../store/taskStore';
import { STEP_META } from '@shopai/shared';
import type { Material, MaterialType, StepStatus } from '@shopai/shared';

const R = 70;
const CIRC = 2 * Math.PI * R;

const TYPE_LABEL: Record<MaterialType, string> = {
  poster_main: '主视觉海报',
  poster_product: '单品海报',
  explore_video: '探店视频',
  promo_video: '促销短片',
  moments_image: '朋友圈配图',
  copywriting: '朋友圈文案',
};

function statusMeta(s: StepStatus | undefined): { text: string; cls: string } {
  switch (s) {
    case 'done':
      return { text: '已完成', cls: 'text-emerald-600' };
    case 'running':
      return { text: '进行中', cls: 'text-brand' };
    case 'failed':
      return { text: '失败', cls: 'text-red-500' };
    default:
      return { text: '等待中', cls: 'text-gray-300' };
  }
}

function MaterialCard({ m }: { m: Material }) {
  return (
    <div className="rounded-xl bg-white shadow-sm overflow-hidden">
      <div className="text-xs text-gray-400 px-3 pt-2">{TYPE_LABEL[m.type] ?? m.type}</div>
      <div className="p-3">
        {m.type === 'copywriting' ? (
          <p className="text-sm text-gray-700 whitespace-pre-wrap max-h-32 overflow-auto">
            {m.content}
          </p>
        ) : m.url ? (
          m.type === 'explore_video' || m.type === 'promo_video' ? (
            <video src={m.url} controls className="w-full rounded-lg bg-black" />
          ) : (
            <img src={m.url} alt={m.title} className="w-full rounded-lg" />
          )
        ) : (
          <div className="text-xs text-gray-300">生成中…</div>
        )}
        <div className="mt-1 text-xs text-gray-500 truncate">{m.title}</div>
      </div>
    </div>
  );
}

export default function GeneratingPage() {
  const [params] = useSearchParams();
  const taskId = params.get('taskId');
  const demo = params.get('demo') === '1';
  const navigate = useNavigate();

  const progress = useTaskStore((s) => s.progress);
  const stepStatus = useTaskStore((s) => s.stepStatus);
  const materials = useTaskStore((s) => s.materials);
  const failedStep = useTaskStore((s) => s.failedStep);
  const failedMessage = useTaskStore((s) => s.failedMessage);

  const setTask = useTaskStore((s) => s.setTask);
  const setProgress = useTaskStore((s) => s.setProgress);
  const setStepStatus = useTaskStore((s) => s.setStepStatus);
  const setMaterials = useTaskStore((s) => s.setMaterials);
  const upsertMaterial = useTaskStore((s) => s.upsertMaterial);
  const setFailed = useTaskStore((s) => s.setFailed);

  const completedRef = useRef(false);

  useEffect(() => {
    if (demo || !taskId) return;
    let active = true;

    (async () => {
      try {
        const t = await api.getTask(taskId);
        if (!active) return;
        setTask(t);
        setProgress(t.progress ?? 0);
        if (t.status === 'completed') {
          navigate(`/results?taskId=${encodeURIComponent(taskId)}&demo=0`);
          return;
        }
        if (t.status === 'failed') {
          setFailed('task', t.errorMessage || '生成失败');
        }
        const ms = await api.getMaterials(taskId);
        if (active) setMaterials(ms);
      } catch {
        /* 后端不可用时忽略，仍尝试连接 WS */
      }
      if (!active) return;
      connectTask(taskId, {
        onProgress: (p) => {
          setProgress(p.progress);
          setStepStatus(p.stepStatus);
        },
        onMaterialReady: (m) => upsertMaterial(m),
        onCompleted: () => {
          if (completedRef.current) return;
          completedRef.current = true;
          navigate(`/results?taskId=${encodeURIComponent(taskId)}&demo=0`);
        },
        onFailed: (d) => setFailed(d.step, d.message),
      });
    })();

    return () => {
      active = false;
      disconnectTask();
    };
  }, [taskId, demo, navigate, setTask, setProgress, setStepStatus, setMaterials, upsertMaterial, setFailed]);

  // 演示模式：保持原有占位交互
  if (demo) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold mb-2">AI 正在生成素材</h1>
        <p className="text-gray-500 mb-10">请稍候，多个素材正在并行产出。</p>
        <div className="mx-auto w-40 h-40 rounded-full border-8 border-gray-100 border-t-brand animate-spin" />
        <p className="mt-10 text-sm text-amber-600 mb-4 bg-amber-50 rounded-lg px-3 py-2 inline-block">
          演示模式：真实生成链路将在后端可用后通过队列实时推进。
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
    );
  }

  const offset = CIRC * (1 - progress / 100);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-1 text-center">AI 正在生成素材</h1>
      <p className="text-gray-500 mb-8 text-center">实时进度 · 可关闭页面稍后回来查看</p>

      {failedStep && (
        <div className="mb-6 rounded-xl bg-red-50 text-red-600 text-sm px-4 py-3">
          部分素材生成失败：{failedMessage || failedStep}
        </div>
      )}

      <div className="flex flex-col items-center">
        <div className="relative w-44 h-44">
          <svg width="176" height="176" className="transform -rotate-90">
            <circle cx="88" cy="88" r={R} stroke="#e5e7eb" strokeWidth="14" fill="none" />
            <circle
              cx="88"
              cy="88"
              r={R}
              stroke="#EF4444"
              strokeWidth="14"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset .4s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-3xl font-bold">{progress}%</span>
          </div>
        </div>
      </div>

      <ul className="mt-8 space-y-2">
        {STEP_META.map((meta) => {
          const st = statusMeta(stepStatus[meta.step]);
          const isRunning = stepStatus[meta.step] === 'running';
          return (
            <li
              key={meta.step}
              className="flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-sm"
            >
              <span className="text-sm font-medium">{meta.label}</span>
              <span className={`text-sm flex items-center gap-2 ${st.cls}`}>
                {isRunning && (
                  <span className="w-3 h-3 rounded-full border-2 border-brand border-t-transparent animate-spin" />
                )}
                {st.text}
              </span>
            </li>
          );
        })}
      </ul>

      {materials.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-semibold mb-3">已生成素材</h2>
          <div className="grid grid-cols-2 gap-3">
            {materials.map((m) => (
              <MaterialCard key={m.id} m={m} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
