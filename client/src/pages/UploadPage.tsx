import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { mockTask } from '../lib/mock';
import { useTaskStore } from '../store/taskStore';

const INTENT_CHIPS = [
  '新店开业 全场8折',
  '周末家庭聚餐优惠',
  '新品上市 免费试吃',
  '节日限定套餐',
  '老客回馈 限时秒杀',
];

const MAX_FILES = 8;
const MIN_FILES = 3;

export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [intent, setIntent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const setTask = useTaskStore((s) => s.setTask);
  const setDemo = useTaskStore((s) => s.setDemo);

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => {
      const next = [...prev, ...accepted].slice(0, MAX_FILES);
      setPreviews(next.map((f) => URL.createObjectURL(f)));
      return next;
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    maxFiles: MAX_FILES,
    maxSize: 20 * 1024 * 1024,
  });

  useEffect(() => {
    return () => previews.forEach((p) => URL.revokeObjectURL(p));
  }, [previews]);

  const removeFile = (i: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
    setPreviews((prev) => {
      const url = prev[i];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, idx) => idx !== i);
    });
  };

  const submit = async () => {
    setError('');
    if (files.length < MIN_FILES) {
      setError(`请至少上传 ${MIN_FILES} 张照片`);
      return;
    }
    if (!intent.trim()) {
      setError('请填写营销意图');
      return;
    }
    setLoading(true);
    try {
      const task = await api.createTask(files, intent.trim());
      setTask(task);
      setDemo(false);
      navigate(`/analysis?taskId=${encodeURIComponent(task.id)}`);
    } catch {
      // 演示兜底：后端不可用（如沙箱无数据库）时使用 mock，保证 UI 可走通
      const demoTask = mockTask(intent.trim());
      setTask(demoTask);
      setDemo(true);
      navigate(`/analysis?taskId=${encodeURIComponent(demoTask.id)}&demo=1`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">上传店铺素材</h1>
      <p className="text-gray-500 mb-6">
        拍照 / 上传 {MIN_FILES}-{MAX_FILES} 张店面、产品或环境照片，再用一句话说出你的营销意图。
      </p>

      <div
        {...getRootProps()}
        className={`rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition ${
          isDragActive
            ? 'border-brand bg-brand/5'
            : 'border-gray-200 bg-white hover:border-brand/50'
        }`}
      >
        <input {...getInputProps()} />
        <div className="text-4xl mb-3">📷</div>
        <p className="text-gray-500">
          {isDragActive ? '松手即可上传' : '拖拽或点击上传照片'}
        </p>
        <p className="text-xs text-gray-400 mt-1">支持 JPG/PNG，单张 ≤ 20MB</p>
      </div>

      {previews.length > 0 && (
        <div className="mt-5 grid grid-cols-3 sm:grid-cols-4 gap-3">
          {previews.map((src, i) => (
            <div key={i} className="relative group">
              <img
                src={src}
                alt=""
                className="w-full h-24 object-cover rounded-xl border border-gray-100"
              />
              <button
                onClick={() => removeFile(i)}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                type="button"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          营销意图
        </label>
        <textarea
          className="w-full rounded-xl border border-gray-200 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand/40"
          rows={3}
          value={intent}
          onChange={(e) => setIntent(e.target.value)}
          placeholder="例如：周末新店开业，全场 8 折"
        />
        <div className="flex flex-wrap gap-2 mt-2">
          {INTENT_CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setIntent(c)}
              className="text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-brand/10 hover:text-brand transition"
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      <button
        onClick={submit}
        disabled={loading}
        className="mt-6 w-full rounded-xl bg-brand text-white py-3 font-medium disabled:opacity-60 hover:bg-brand/90 transition"
      >
        {loading ? '正在创建任务…' : `开始生成（${files.length} 张）`}
      </button>
    </div>
  );
}
