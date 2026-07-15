import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { mockMaterials } from '../lib/mock';
import type { Material } from '@shopai/shared';
import { MaterialType } from '@shopai/shared';

const TYPE_LABEL: Record<string, string> = {
  poster_main: '主视觉海报',
  poster_product: '单品特写海报',
  explore_video: '探店视频',
  promo_video: '促销短片',
  moments_image: '朋友圈图文',
  copywriting: '推广文案',
};

const ICON: Record<string, string> = {
  explore_video: '🎬',
  promo_video: '🎬',
  copywriting: '📝',
};

export default function ResultsPage() {
  const [params] = useSearchParams();
  const taskId = params.get('taskId');
  const demo = params.get('demo') === '1';
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMock, setIsMock] = useState(demo);
  const [generatingVideos, setGeneratingVideos] = useState(false);

  useEffect(() => {
    let alive = true;
    if (taskId) {
      api
        .getMaterials(taskId)
        .then((list) => {
          if (!alive) return;
          if (list.length > 0) {
            setMaterials(list);
            setIsMock(false);
          } else {
            setMaterials(mockMaterials());
            setIsMock(true);
          }
        })
        .catch(() => {
          if (!alive) return;
          setMaterials(mockMaterials());
          setIsMock(true);
        })
        .finally(() => alive && setLoading(false));
    } else {
      setMaterials(mockMaterials());
      setIsMock(true);
      setLoading(false);
    }
    return () => {
      alive = false;
    };
  }, [taskId]);

  const videoCount = materials.filter(
    (m) => m.type === MaterialType.ExploreVideo || m.type === MaterialType.PromoVideo
  ).length;
  const posterCount = materials.filter(
    (m) => m.type === MaterialType.PosterMain || m.type === MaterialType.PosterProduct
  ).length;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">素材已生成</h1>
      <p className="text-gray-500 mb-6">
        共 {materials.length} 份素材：{posterCount} 张海报、{videoCount} 个视频、其余图文与文案。
      </p>

      {isMock && (
        <p className="mb-6 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
          演示模式：以下为示例素材占位。接入真实数据库与 AI 生成（本地起 PG 后）将展示实际产出并可下载。
        </p>
      )}

      {loading ? (
        <p className="text-gray-400">加载中…</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {materials.map((m) => {
            const isPoster =
              m.type === MaterialType.PosterMain || m.type === MaterialType.PosterProduct;
            const isVideo =
              m.type === MaterialType.ExploreVideo || m.type === MaterialType.PromoVideo;
            const isVideoFile = !!m.url && /\.(mp4|webm|mov|m3u8)$/i.test(m.url);
            const isPlaceholderVideo = isVideo && !!m.url && !isVideoFile;
            const downloadUrl = m.id && !isMock ? `/api/materials/${m.id}/download` : m.url;
            return (
              <div key={m.id} className="rounded-2xl bg-white shadow-sm overflow-hidden">
                {isVideoFile ? (
                  <video
                    src={m.url ?? undefined}
                    controls
                    className="w-full bg-black aspect-[9/16]"
                  />
                ) : isPlaceholderVideo ? (
                  <div className="relative">
                    <img
                      src={m.url ?? undefined}
                      alt={m.title}
                      className="w-full aspect-[9/16] object-cover bg-black"
                    />
                    <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-full bg-black/60 text-white">
                      视频占位 · 后期生成
                    </span>
                  </div>
                ) : isPoster && m.url ? (
                  <img
                    src={m.url ?? undefined}
                    alt={m.title}
                    className={m.type === MaterialType.PosterMain ? 'w-full' : 'w-full aspect-square object-cover'}
                  />
                ) : (
                  <div className="h-40 bg-gradient-to-br from-brand/10 to-gray-100 flex items-center justify-center text-4xl">
                    {ICON[m.type] ?? '🖼️'}
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-brand/10 text-brand">
                      {TYPE_LABEL[m.type] ?? m.type}
                    </span>
                    {m.durationSec != null && (
                      <span className="text-xs text-gray-400">{m.durationSec}s</span>
                    )}
                  </div>
                  <div className="font-medium">{m.title}</div>
                  <div className="text-sm text-gray-500 mt-1 whitespace-pre-line">
                    {m.content ? m.content : m.description}
                  </div>
                  <a
                    href={downloadUrl ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className={`mt-3 block text-center rounded-lg py-2 text-sm transition ${
                      isMock
                        ? 'border border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'border border-gray-200 text-gray-600 hover:border-brand hover:text-brand'
                    }`}
                    onClick={(e) => {
                      if (isMock) e.preventDefault();
                    }}
                  >
                    {isMock
                      ? '示例（不可下载）'
                      : isPlaceholderVideo
                      ? '预览封面'
                      : isVideo
                      ? '预览'
                      : '下载'}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          className="flex-1 rounded-xl bg-brand text-white py-3 font-medium hover:bg-brand/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={isMock || generatingVideos}
          onClick={async () => {
            if (!taskId) return;
            setGeneratingVideos(true);
            try {
              const list = await api.generateVideos(taskId);
              if (list.length) {
                setMaterials((prev) => [...prev, ...list]);
                setIsMock(false);
              }
            } catch (e) {
              alert('生成视频失败：' + (e as Error).message);
            } finally {
              setGeneratingVideos(false);
            }
          }}
        >
          {generatingVideos ? '视频生成中…' : '生成探店视频 + 配音'}
        </button>
        <button
          className="flex-1 rounded-xl bg-brand text-white py-3 font-medium hover:bg-brand/90 transition"
          disabled={isMock}
        >
          {isMock ? '一键下载全部（示例）' : '一键下载全部'}
        </button>
        <button
          onClick={() => location.assign('/upload')}
          className="rounded-xl border border-gray-200 px-6 py-3 font-medium hover:border-brand hover:text-brand transition"
        >
          再生成一批
        </button>
      </div>
    </div>
  );
}
