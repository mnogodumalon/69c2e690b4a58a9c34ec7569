import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Rrfcgh } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { RrfcghDialog } from '@/components/dialogs/RrfcghDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  IconAlertCircle,
  IconPlus,
  IconPencil,
  IconTrash,
  IconCalendar,
  IconClipboardList,
  IconCircleCheck,
  IconCircleDashed,
  IconLoader2,
} from '@tabler/icons-react';

type StatusKey = 'offen' | 'in_bearbeitung' | 'abgeschlossen';

const COLUMNS: { key: StatusKey; label: string; icon: React.ReactNode; color: string; badgeClass: string }[] = [
  {
    key: 'offen',
    label: 'Offen',
    icon: <IconCircleDashed size={18} className="shrink-0" />,
    color: 'border-amber-400/40 bg-amber-50/50 dark:bg-amber-950/20',
    badgeClass: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  {
    key: 'in_bearbeitung',
    label: 'In Bearbeitung',
    icon: <IconLoader2 size={18} className="shrink-0" />,
    color: 'border-blue-400/40 bg-blue-50/50 dark:bg-blue-950/20',
    badgeClass: 'bg-blue-100 text-blue-700 border-blue-200',
  },
  {
    key: 'abgeschlossen',
    label: 'Abgeschlossen',
    icon: <IconCircleCheck size={18} className="shrink-0" />,
    color: 'border-emerald-400/40 bg-emerald-50/50 dark:bg-emerald-950/20',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
];

export default function DashboardOverview() {
  const { rrfcgh, loading, error, fetchAll } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Rrfcgh | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Rrfcgh | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<StatusKey>('offen');

  const columns = useMemo(() => {
    const map: Record<StatusKey, Rrfcgh[]> = { offen: [], in_bearbeitung: [], abgeschlossen: [] };
    for (const r of rrfcgh) {
      const key = (r.fields.status?.key ?? 'offen') as StatusKey;
      if (map[key]) map[key].push(r);
      else map['offen'].push(r);
    }
    return map;
  }, [rrfcgh]);

  const totalCount = rrfcgh.length;
  const doneCount = columns['abgeschlossen'].length;
  const openCount = columns['offen'].length;

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  function openCreate(status: StatusKey) {
    setEditRecord(null);
    setDefaultStatus(status);
    setDialogOpen(true);
  }

  function openEdit(record: Rrfcgh) {
    setEditRecord(record);
    setDialogOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await LivingAppsService.deleteRrfcghEntry(deleteTarget.record_id);
    fetchAll();
    setDeleteTarget(null);
  }

  async function handleSubmit(fields: Rrfcgh['fields']) {
    if (editRecord) {
      await LivingAppsService.updateRrfcghEntry(editRecord.record_id, fields);
    } else {
      await LivingAppsService.createRrfcghEntry(fields);
    }
    fetchAll();
  }

  const statusOpt = LOOKUP_OPTIONS.rrfcgh?.status?.find(o => o.key === defaultStatus);
  const defaultValues = editRecord
    ? editRecord.fields
    : statusOpt
    ? { status: statusOpt }
    : undefined;

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          title="Gesamt"
          value={String(totalCount)}
          description="Alle Aufgaben"
          icon={<IconClipboardList size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Offen"
          value={String(openCount)}
          description="Ausstehend"
          icon={<IconCircleDashed size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Erledigt"
          value={String(doneCount)}
          description={totalCount > 0 ? `${Math.round((doneCount / totalCount) * 100)} % abgeschlossen` : '0 % abgeschlossen'}
          icon={<IconCircleCheck size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Kanban board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((col) => {
          const cards = columns[col.key];
          return (
            <div
              key={col.key}
              className={`rounded-2xl border-2 ${col.color} flex flex-col min-h-[320px] overflow-hidden`}
            >
              {/* Column header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-inherit">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`p-1 rounded-lg ${col.badgeClass}`}>{col.icon}</span>
                  <span className="font-semibold text-sm text-foreground truncate">{col.label}</span>
                  <Badge variant="secondary" className="text-xs font-medium shrink-0">
                    {cards.length}
                  </Badge>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 shrink-0 rounded-lg"
                  onClick={() => openCreate(col.key)}
                  title={`Neue Aufgabe in "${col.label}" erstellen`}
                >
                  <IconPlus size={16} className="shrink-0" />
                </Button>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {cards.length === 0 && (
                  <button
                    onClick={() => openCreate(col.key)}
                    className="w-full py-8 flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-current/20 text-muted-foreground hover:bg-white/50 transition-colors"
                  >
                    <IconPlus size={20} stroke={1.5} />
                    <span className="text-xs">Aufgabe hinzufügen</span>
                  </button>
                )}
                {cards.map((record) => (
                  <TaskCard
                    key={record.record_id}
                    record={record}
                    badgeClass={col.badgeClass}
                    onEdit={() => openEdit(record)}
                    onDelete={() => setDeleteTarget(record)}
                  />
                ))}
              </div>

              {/* Footer add button */}
              {cards.length > 0 && (
                <div className="px-3 pb-3 pt-1">
                  <button
                    onClick={() => openCreate(col.key)}
                    className="w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-muted-foreground hover:bg-white/60 transition-colors"
                  >
                    <IconPlus size={14} className="shrink-0" />
                    Aufgabe hinzufügen
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Dialogs */}
      <RrfcghDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={handleSubmit}
        defaultValues={defaultValues as Rrfcgh['fields'] | undefined}
        enablePhotoScan={AI_PHOTO_SCAN['Rrfcgh']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Rrfcgh']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Aufgabe löschen"
        description={`"${deleteTarget?.fields.titel ?? 'Aufgabe'}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function TaskCard({
  record,
  badgeClass,
  onEdit,
  onDelete,
}: {
  record: Rrfcgh;
  badgeClass: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { titel, beschreibung, datum, anmerkungen } = record.fields;

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow p-3 flex flex-col gap-2">
      {/* Title row */}
      <div className="flex items-start gap-2 min-w-0">
        <span className="font-semibold text-sm text-foreground leading-snug flex-1 min-w-0 truncate">
          {titel ?? '(Kein Titel)'}
        </span>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={onEdit}
            className="flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title="Bearbeiten"
          >
            <IconPencil size={14} className="shrink-0" />
          </button>
          <button
            onClick={onDelete}
            className="flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
            title="Löschen"
          >
            <IconTrash size={14} className="shrink-0" />
          </button>
        </div>
      </div>

      {/* Description */}
      {beschreibung && (
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{beschreibung}</p>
      )}

      {/* Anmerkungen */}
      {anmerkungen && (
        <p className="text-xs text-muted-foreground/80 italic line-clamp-1">{anmerkungen}</p>
      )}

      {/* Footer: date */}
      {datum && (
        <div className={`inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-lg text-xs font-medium border ${badgeClass}`}>
          <IconCalendar size={11} className="shrink-0" />
          {formatDate(datum)}
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
