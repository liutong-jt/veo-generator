import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { History as HistoryIcon, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import { api, type Generation } from '@/lib/api'
import GenerationCard from '@/components/GenerationCard'
import GenerationDetailModal from '@/components/GenerationDetailModal'
import { formatDateShanghai } from '@/lib/datetime'

interface HistoryProps {
  apiKey: string
}

export default function History({ apiKey: _ }: HistoryProps) {
  const { toast } = useToast()
  const [generations, setGenerations] = useState<Generation[]>([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [selectedGen, setSelectedGen] = useState<Generation | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Generation | null>(null)
  const [deleteSourceFiles, setDeleteSourceFiles] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const pageSize = 12

  useEffect(() => {
    loadHistory()
  }, [typeFilter, statusFilter, startAt, endAt, page])

  const loadHistory = async () => {
    setLoading(true)
    try {
      const params: any = {
        page,
        pageSize,
      }
      if (typeFilter !== 'all') {
        params.type = typeFilter
      }
      if (statusFilter !== 'all') {
        params.status = statusFilter
      }
      if (search) {
        params.search = search
      }

      if (startAt) {
        params.startAt = startAt
      }
      if (endAt) {
        params.endAt = endAt
      }

      const response = await api.getHistory(params)
      setGenerations(response.items)
      setTotal(response.total)
    } catch (error) {
      console.error('加载历史记录失败', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    setPage(1)
    loadHistory()
  }

  const handleToggleFavorite = async (id: string) => {
    try {
      const response = await api.toggleFavorite(id)
      setGenerations(prev =>
        prev.map(g => (g.id === id ? { ...g, is_favorite: response.is_favorite } : g))
      )
    } catch (error) {
      toast({
        title: '操作失败',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async (gen: Generation) => {
    setDeleteTarget(gen)
    setDeleteSourceFiles(false)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    if (deleting) return
    setDeleting(true)

    try {
      const gen = deleteTarget

      if (deleteSourceFiles) {
        const candidates = [gen.result_path, gen.thumbnail_path, ...(gen.reference_images || [])]
        for (const p of candidates) {
          if (!p) continue
          await api.deleteLocalFile(p)
        }
      }

      await api.deleteHistory(gen.id)
      setGenerations(prev => prev.filter(g => g.id !== gen.id))
      setDeleteTarget(null)
      toast({
        title: '删除成功',
      })
    } catch (error: any) {
      toast({
        title: '删除失败',
        description: error?.message || '未知错误',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const formatDate = (dateStr: string) =>
    formatDateShanghai(dateStr, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })

  const handleSaveAs = async (filePath: string | undefined, type: string, suggestedName?: string) => {
    if (!filePath) return
    try {
      const res = await api.saveFileAs(filePath, suggestedName)
      if (res.success && !res.canceled) {
        toast({
          title: '下载成功',
          description: type === 'video' ? '视频已保存' : '图片已保存',
        })
      }
    } catch (error: any) {
      toast({
        title: '下载失败',
        description: error?.message || '未知错误',
        variant: 'destructive',
      })
    }
  }

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HistoryIcon className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">历史记录</h1>
          <span className="text-sm text-muted-foreground ml-2">共 {total} 条</span>
        </div>
      </div>

      {/* 过滤器 */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-28">
              <SelectValue placeholder="类型" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部类型</SelectItem>
              <SelectItem value="video">视频</SelectItem>
              <SelectItem value="image">图片</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-28">
            <SelectValue placeholder="状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="completed">已完成</SelectItem>
            <SelectItem value="processing">处理中</SelectItem>
            <SelectItem value="failed">失败</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex-1 flex gap-2">
          <input
            type="datetime-local"
            value={startAt}
            onChange={(e) => {
              setStartAt(e.target.value)
              setPage(1)
            }}
            className="h-10 px-3 border rounded-md bg-background"
          />
          <input
            type="datetime-local"
            value={endAt}
            onChange={(e) => {
              setEndAt(e.target.value)
              setPage(1)
            }}
            className="h-10 px-3 border rounded-md bg-background"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索提示词..."
            className="flex-1 h-10 px-3 border rounded-md bg-background"
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <Button variant="secondary" onClick={handleSearch}>
            <Search className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 列表 */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, idx) => (
            <div key={idx} className="aspect-video bg-muted rounded-lg animate-pulse" />
          ))}
        </div>
      ) : generations.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>暂无历史记录</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {generations.map((gen) => (
            <GenerationCard
              key={gen.id}
              gen={gen}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              onPreview={setSelectedGen}
              onToggleFavorite={handleToggleFavorite}
              onDelete={handleDelete}
              onDownload={handleSaveAs}
              formatDate={formatDate}
            />
          ))}
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            上一页
          </Button>
          <span className="flex items-center px-4 text-sm">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            下一页
          </Button>
        </div>
      )}

      <GenerationDetailModal
        gen={selectedGen}
        onClose={() => setSelectedGen(null)}
        onDownload={handleSaveAs}
      />

      {deleteTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => (deleting ? null : setDeleteTarget(null))}>
            <div className="w-full max-w-md rounded-lg border bg-background p-4" onClick={(e) => e.stopPropagation()}>
              <div className="text-lg font-semibold">删除记录</div>
              <div className="mt-2 text-sm text-muted-foreground">确定要删除这条记录吗？</div>

              <label className="mt-4 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={deleteSourceFiles}
                  onChange={(e) => setDeleteSourceFiles(e.target.checked)}
                />
                同时删除本地源文件（图片/视频/缩略图）
              </label>

              <div className="mt-5 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  取消
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDelete}
                  disabled={deleting}
                >
                  {deleting ? '删除中...' : '确认删除'}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
