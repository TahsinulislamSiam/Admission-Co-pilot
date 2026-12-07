import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { Trophy, Plus, Trash2, Pencil, X, ExternalLink, MapPin } from 'lucide-react'
import {
  useRankings,
  useAddRanking,
  useUpdateRanking,
  useDeleteRanking,
} from '@/features/rankings/hooks/useRankings'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Label, Field } from '@/components/ui/Input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/Select'
import { SkeletonList } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const EMPTY = {
  university: '',
  shortName: '',
  category: 'public',
  city: '',
  nationalRank: '',
  worldRank: '',
  score: '',
  year: String(new Date().getFullYear()),
  source: '',
  sourceUrl: '',
  notes: '',
}

/**
 * Ranking editor. One row per university: the position inside its category list
 * plus an optional published world rank. Ranks are typed in by an admin on
 * purpose — the app never derives or guesses a position.
 */
export function AdminRankingsPage() {
  const { t } = useTranslation()
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)

  useDocumentTitle(t('admin.rankings.title'))
  const { data: rankings = [], isLoading } = useRankings('all')
  const addRanking = useAddRanking()
  const updateRanking = useUpdateRanking()
  const deleteRanking = useDeleteRanking()

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const reset = () => {
    setForm(EMPTY)
    setEditingId(null)
  }

  const submit = (e) => {
    e.preventDefault()
    const onSuccess = () => {
      toast.success(
        editingId ? t('admin.rankings.updated') : t('admin.rankings.added')
      )
      reset()
    }
    const onError = (err) => {
      const code = err?.message || 'serverError'
      toast.error(t(`admin.rankings.errors.${code}`, t('admin.rankings.errors.serverError')))
    }

    if (editingId) updateRanking.mutate({ id: editingId, ...form }, { onSuccess, onError })
    else addRanking.mutate(form, { onSuccess, onError })
  }

  const edit = (r) => {
    setEditingId(r.id)
    setForm({
      university: r.university ?? '',
      shortName: r.shortName ?? '',
      category: r.category ?? 'public',
      city: r.city ?? '',
      nationalRank: r.nationalRank != null ? String(r.nationalRank) : '',
      worldRank: r.worldRank != null ? String(r.worldRank) : '',
      score: r.score != null ? String(r.score) : '',
      year: r.year != null ? String(r.year) : '',
      source: r.source ?? '',
      sourceUrl: r.sourceUrl ?? '',
      notes: r.notes ?? '',
    })
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const remove = (r) => {
    deleteRanking.mutate(r.id, {
      onSuccess: () => {
        toast.success(t('admin.rankings.removed', { name: r.university }))
        if (editingId === r.id) reset()
      },
      onError: () => toast.error(t('admin.rankings.errors.serverError')),
    })
  }

  const pending = addRanking.isPending || updateRanking.isPending
  const sorted = [...rankings].sort(
    (a, b) =>
      a.category.localeCompare(b.category) ||
      a.nationalRank - b.nationalRank ||
      a.university.localeCompare(b.university)
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Trophy className="h-6 w-6 text-brand-600" />
          {t('admin.rankings.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t('admin.rankings.subtitle')}</p>
      </div>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            {editingId ? t('admin.rankings.editHeading') : t('admin.rankings.addHeading')}
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={reset}>
                <X className="h-4 w-4" />
                {t('admin.rankings.cancelEdit')}
              </Button>
            )}
          </h2>

          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field>
                <Label htmlFor="rank-university">{t('admin.rankings.university')}</Label>
                <Input
                  id="rank-university"
                  value={form.university}
                  onChange={set('university')}
                  placeholder={t('admin.rankings.universityPlaceholder')}
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="rank-short">{t('admin.rankings.shortName')}</Label>
                <Input
                  id="rank-short"
                  value={form.shortName}
                  onChange={set('shortName')}
                  placeholder="BUET"
                />
              </Field>
              <Field>
                <Label htmlFor="rank-category">{t('admin.rankings.category')}</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
                >
                  <SelectTrigger id="rank-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">{t('rankings.category.public')}</SelectItem>
                    <SelectItem value="private">{t('rankings.category.private')}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <Label htmlFor="rank-position">{t('admin.rankings.position')}</Label>
                <Input
                  id="rank-position"
                  type="number"
                  min="1"
                  value={form.nationalRank}
                  onChange={set('nationalRank')}
                  placeholder="1"
                  required
                />
              </Field>
              <Field>
                <Label htmlFor="rank-world">{t('admin.rankings.worldRank')}</Label>
                <Input
                  id="rank-world"
                  type="number"
                  min="1"
                  value={form.worldRank}
                  onChange={set('worldRank')}
                  placeholder="801-1000"
                />
              </Field>
              <Field>
                <Label htmlFor="rank-score">{t('admin.rankings.score')}</Label>
                <Input
                  id="rank-score"
                  type="number"
                  min="0"
                  max="100"
                  value={form.score}
                  onChange={set('score')}
                  placeholder="78"
                />
              </Field>
              <Field>
                <Label htmlFor="rank-city">{t('admin.rankings.city')}</Label>
                <Input id="rank-city" value={form.city} onChange={set('city')} />
              </Field>
              <Field>
                <Label htmlFor="rank-year">{t('admin.rankings.year')}</Label>
                <Input
                  id="rank-year"
                  type="number"
                  min="1900"
                  max="2200"
                  value={form.year}
                  onChange={set('year')}
                />
              </Field>
              <Field>
                <Label htmlFor="rank-source">{t('admin.rankings.source')}</Label>
                <Input
                  id="rank-source"
                  value={form.source}
                  onChange={set('source')}
                  placeholder={t('admin.rankings.sourcePlaceholder')}
                />
              </Field>
              <Field className="sm:col-span-2">
                <Label htmlFor="rank-source-url">{t('admin.rankings.sourceUrl')}</Label>
                <Input
                  id="rank-source-url"
                  value={form.sourceUrl}
                  onChange={set('sourceUrl')}
                  placeholder="https://"
                />
              </Field>
              <Field className="sm:col-span-2 lg:col-span-3">
                <Label htmlFor="rank-notes">{t('admin.rankings.notes')}</Label>
                <Input
                  id="rank-notes"
                  value={form.notes}
                  onChange={set('notes')}
                  placeholder={t('admin.rankings.notesPlaceholder')}
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={pending}>
                {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {pending
                  ? t('admin.rankings.saving')
                  : editingId
                    ? t('admin.rankings.save')
                    : t('admin.rankings.add')}
              </Button>
              <p className="text-xs text-slate-400">{t('admin.rankings.rankHint')}</p>
            </div>
          </form>
        </CardContent>
      </Card>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {t('admin.rankings.listHeading', { count: rankings.length })}
      </h2>

      {isLoading ? (
        <SkeletonList count={3} />
      ) : sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title={t('admin.rankings.emptyTitle')}
            description={t('admin.rankings.emptyBody')}
          />
        </Card>
      ) : (
        <Card>
          <CardContent className="p-5">
            <ul className="divide-y divide-slate-100">
              {sorted.map((r) => (
                <li key={r.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 tabular-nums">
                    {r.nationalRank}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-slate-800">
                      {r.university}
                      <Badge variant={r.category === 'public' ? 'brand' : 'purple'}>
                        {t(`rankings.category.${r.category}`)}
                      </Badge>
                      {r.year && <span className="text-xs text-slate-400">{r.year}</span>}
                    </p>
                    <p className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      {r.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {r.city}
                        </span>
                      )}
                      {r.worldRank != null && (
                        <span>{t('rankings.worldRank', { rank: r.worldRank })}</span>
                      )}
                      {r.score != null && <span>{r.score}/100</span>}
                      {r.source && <span>{r.source}</span>}
                      {r.sourceUrl && (
                        <a
                          href={r.sourceUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 text-brand-600 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {t('admin.rankings.openSource')}
                        </a>
                      )}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => edit(r)}
                    aria-label={t('admin.rankings.edit')}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(r)}
                    disabled={deleteRanking.isPending}
                    className="text-red-600 hover:bg-red-50"
                    aria-label={t('admin.rankings.remove')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default AdminRankingsPage
