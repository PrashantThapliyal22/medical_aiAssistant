import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate }           from 'react-router-dom';
import { scheduleApi }                      from '../../api/schedule';
import { doctorApi }                        from '../../api/doctors';
import { useToast }                         from '../../contexts/ToastContext';
import Button                               from '../../components/common/Button';
import Input                                from '../../components/common/Input';
import ConfirmModal                         from '../../components/common/ConfirmModal';
import './DoctorSchedulePage.css';

const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

const DURATION_OPTIONS = [10, 15, 20, 30, 45, 60, 90];

function defaultWeek(existing) {
  return DAYS.map(d => {
    const found = existing.find(r => r.day_of_week === d.value);
    return {
      dayOfWeek:  d.value,
      isWorking:  found ? found.is_working  : (d.value >= 1 && d.value <= 5),
      startTime:  found ? found.start_time  : '09:00',
      endTime:    found ? found.end_time    : '17:00',
    };
  });
}

const toMins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

function validateBlockForm(blockForm, week) {
  if (!blockForm.blockDate) return null;

  const dayOfWeek = new Date(blockForm.blockDate + 'T12:00:00').getDay();
  const daySchedule = week.find(d => d.dayOfWeek === dayOfWeek);

  if (!daySchedule || !daySchedule.isWorking) {
    return { type: 'error', msg: 'Doctor is not working on this day. Set working hours first.' };
  }

  const { startTime: shiftStart, endTime: shiftEnd } = daySchedule;

  if (blockForm.startTime || blockForm.endTime) {
    if (!blockForm.startTime || !blockForm.endTime)
      return { type: 'error', msg: 'Provide both start and end time, or leave both blank for a full-day block.' };

    if (toMins(blockForm.startTime) >= toMins(blockForm.endTime))
      return { type: 'error', msg: 'Start time must be before end time.' };

    if (toMins(blockForm.startTime) < toMins(shiftStart) || toMins(blockForm.endTime) > toMins(shiftEnd))
      return { type: 'error', msg: `Time must be within working hours: ${shiftStart}–${shiftEnd}.` };
  }

  return { type: 'ok', shiftStart, shiftEnd };
}

export default function DoctorSchedulePage() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const toast    = useToast();

  const [doctor,         setDoctor]         = useState(null);
  const [week,           setWeek]           = useState(defaultWeek([]));
  const [avgDuration,    setAvgDuration]    = useState(30);
  const [blocks,         setBlocks]         = useState([]);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [addingBlock,    setAddingBlock]    = useState(false);
  const [loading,        setLoading]        = useState(true);
  const [confirm,        setConfirm]        = useState(null); // { title, message, onConfirm }

  const [blockForm, setBlockForm] = useState({
    blockDate: '', startTime: '', endTime: '', reason: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [docRes, schedRes, blockRes] = await Promise.all([
        doctorApi.getById(id),
        scheduleApi.getSchedule(id),
        scheduleApi.getBlocks(id),
      ]);
      setDoctor(docRes.doctor);
      setWeek(defaultWeek(schedRes.schedule));
      setAvgDuration(schedRes.avgApptDuration || 30);
      setBlocks(blockRes.blocks);
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => { load(); }, [load]);

  const updateDay = (dayOfWeek, field, value) =>
    setWeek(w => w.map(d => d.dayOfWeek === dayOfWeek ? { ...d, [field]: value } : d));

  // ── Save schedule with confirmation ────────────────────────────────────────
  const handleSaveSchedule = () => {
    const workingDays = week.filter(d => d.isWorking).map(d => DAYS.find(x => x.value === d.dayOfWeek).label);
    setConfirm({
      title:        'Save Schedule Changes?',
      message:      workingDays.length
        ? `Working days will be set to: ${workingDays.join(', ')}. Appointments outside these hours won't be affected retroactively.`
        : 'No working days are set — the doctor will show as unavailable on all days.',
      confirmLabel: 'Save',
      variant:      'primary',
      onConfirm:    doSaveSchedule,
    });
  };

  const doSaveSchedule = async () => {
    setConfirm(null);
    setSavingSchedule(true);
    try {
      await scheduleApi.updateSchedule(id, { days: week, avgApptDuration: avgDuration });
      toast.showToast('Schedule saved', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  // ── Add block ───────────────────────────────────────────────────────────────
  const handleAddBlock = async (e) => {
    e.preventDefault();
    const validation = validateBlockForm(blockForm, week);
    if (validation?.type === 'error') {
      toast.showToast(validation.msg, 'error');
      return;
    }
    const isFullDay  = !blockForm.startTime && !blockForm.endTime;
    const timeLabel  = isFullDay
      ? 'Full day'
      : `${blockForm.startTime}–${blockForm.endTime}`;
    const dateLabel  = new Date(blockForm.blockDate + 'T12:00:00').toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
    });

    setConfirm({
      title:        'Add Unavailability Block?',
      message:      `Block ${dateLabel} (${timeLabel})${blockForm.reason ? ` — "${blockForm.reason}"` : ''}? Existing appointments on this period will not be automatically cancelled.`,
      confirmLabel: 'Add Block',
      variant:      'danger',
      onConfirm:    doAddBlock,
    });
  };

  const doAddBlock = async () => {
    setConfirm(null);
    setAddingBlock(true);
    try {
      const { block } = await scheduleApi.createBlock(id, {
        blockDate: blockForm.blockDate,
        startTime: blockForm.startTime || undefined,
        endTime:   blockForm.endTime   || undefined,
        reason:    blockForm.reason    || undefined,
      });
      setBlocks(prev => [...prev, block].sort((a, b) => a.block_date.localeCompare(b.block_date)));
      setBlockForm({ blockDate: '', startTime: '', endTime: '', reason: '' });
      toast.showToast('Block added', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setAddingBlock(false);
    }
  };

  // ── Delete block with confirmation ─────────────────────────────────────────
  const handleDeleteBlock = (block) => {
    const dateLabel = new Date(block.block_date + 'T12:00:00').toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
    const timeLabel = block.start_time ? `${block.start_time}–${block.end_time}` : 'Full day';

    setConfirm({
      title:        'Remove Block?',
      message:      `Remove the block for ${dateLabel} (${timeLabel})? The time slot will become available for booking again.`,
      confirmLabel: 'Remove',
      variant:      'danger',
      onConfirm:    () => doDeleteBlock(block.id),
    });
  };

  const doDeleteBlock = async (blockId) => {
    setConfirm(null);
    try {
      await scheduleApi.deleteBlock(id, blockId);
      setBlocks(prev => prev.filter(b => b.id !== blockId));
      toast.showToast('Block removed', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  // ── Inline block form feedback ──────────────────────────────────────────────
  const blockValidation = validateBlockForm(blockForm, week);
  const blockDaySchedule = blockForm.blockDate
    ? week.find(d => d.dayOfWeek === new Date(blockForm.blockDate + 'T12:00:00').getDay())
    : null;

  if (loading) return <div className="loading-state">Loading schedule…</div>;

  return (
    <div className="schedule-page">
      <div className="page-header">
        <div>
          <button className="back-btn" onClick={() => navigate('/dashboard/doctors')}>← Doctors</button>
          <h1 className="page-title">{doctor?.name} — Schedule</h1>
          <p className="page-subtitle">{doctor?.specialization || 'General'}</p>
        </div>
      </div>

      {/* Average appointment duration */}
      <div className="card schedule-section">
        <h2 className="section-title">Default Appointment Duration</h2>
        <p className="section-hint">Used to auto-generate available time slots when booking appointments.</p>
        <div className="duration-picker">
          {DURATION_OPTIONS.map(d => (
            <button
              key={d}
              className={`duration-chip ${avgDuration === d ? 'duration-chip--active' : ''}`}
              onClick={() => setAvgDuration(d)}
            >
              {d} min
            </button>
          ))}
        </div>
      </div>

      {/* Weekly shift timings */}
      <div className="card schedule-section">
        <h2 className="section-title">Weekly Shift Timings</h2>
        <p className="section-hint">Set working hours for each day of the week.</p>

        <div className="week-grid">
          {week.map(day => {
            const label = DAYS.find(d => d.value === day.dayOfWeek).label;
            return (
              <div key={day.dayOfWeek} className={`week-row ${!day.isWorking ? 'week-row--off' : ''}`}>
                <label className="week-row__toggle">
                  <input
                    type="checkbox"
                    checked={day.isWorking}
                    onChange={e => updateDay(day.dayOfWeek, 'isWorking', e.target.checked)}
                  />
                  <span className="week-row__day">{label}</span>
                </label>

                {day.isWorking ? (
                  <div className="week-row__times">
                    <input
                      type="time"
                      className="input-field time-input"
                      value={day.startTime}
                      onChange={e => updateDay(day.dayOfWeek, 'startTime', e.target.value)}
                    />
                    <span className="time-sep">to</span>
                    <input
                      type="time"
                      className="input-field time-input"
                      value={day.endTime}
                      onChange={e => updateDay(day.dayOfWeek, 'endTime', e.target.value)}
                    />
                  </div>
                ) : (
                  <span className="week-row__off-label">Not working</span>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: '1.5rem' }}>
          <Button loading={savingSchedule} onClick={handleSaveSchedule}>Save Schedule</Button>
        </div>
      </div>

      {/* Block unavailable periods */}
      <div className="card schedule-section">
        <h2 className="section-title">Block Unavailable Periods</h2>
        <p className="section-hint">
          Mark specific dates or time ranges as unavailable. Leave start/end time blank to block the full day.
          Blocked time must fall within the doctor's working hours.
        </p>

        <form className="block-form" onSubmit={handleAddBlock}>
          <div className="block-form__row">
            <div className="input-group">
              <label className="input-label">Date *</label>
              <input
                type="date"
                className="input-field"
                value={blockForm.blockDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={e => setBlockForm(v => ({ ...v, blockDate: e.target.value, startTime: '', endTime: '' }))}
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label">
                Start time
                {blockDaySchedule?.isWorking && (
                  <span className="time-hint"> (shift: {blockDaySchedule.startTime}–{blockDaySchedule.endTime})</span>
                )}
              </label>
              <input
                type="time"
                className="input-field"
                value={blockForm.startTime}
                min={blockDaySchedule?.isWorking ? blockDaySchedule.startTime : undefined}
                max={blockDaySchedule?.isWorking ? blockDaySchedule.endTime   : undefined}
                onChange={e => setBlockForm(v => ({ ...v, startTime: e.target.value }))}
                disabled={!blockForm.blockDate || blockValidation?.type === 'error'}
              />
            </div>

            <div className="input-group">
              <label className="input-label">End time</label>
              <input
                type="time"
                className="input-field"
                value={blockForm.endTime}
                min={blockForm.startTime || (blockDaySchedule?.isWorking ? blockDaySchedule.startTime : undefined)}
                max={blockDaySchedule?.isWorking ? blockDaySchedule.endTime : undefined}
                onChange={e => setBlockForm(v => ({ ...v, endTime: e.target.value }))}
                disabled={!blockForm.blockDate || blockValidation?.type === 'error'}
              />
            </div>
          </div>

          {/* Inline validation feedback */}
          {blockForm.blockDate && blockValidation?.type === 'error' && (
            <div className="block-validation-error">⚠ {blockValidation.msg}</div>
          )}
          {blockForm.blockDate && blockValidation?.type === 'ok' && !blockForm.startTime && (
            <div className="block-validation-ok">
              ✓ Working day ({blockValidation.shiftStart}–{blockValidation.shiftEnd}) — leave times blank for a full-day block.
            </div>
          )}

          <div className="block-form__row" style={{ marginTop: '.5rem' }}>
            <Input
              label="Reason (optional)"
              placeholder="e.g. Holiday, Conference, Emergency leave"
              value={blockForm.reason}
              onChange={e => setBlockForm(v => ({ ...v, reason: e.target.value }))}
            />
            <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
              <Button
                type="submit"
                loading={addingBlock}
                disabled={blockValidation?.type === 'error'}
              >
                + Add Block
              </Button>
            </div>
          </div>
        </form>

        {blocks.length === 0 ? (
          <p className="empty-hint">No upcoming blocks.</p>
        ) : (
          <div className="blocks-list">
            {blocks.map(b => (
              <div key={b.id} className="block-item">
                <div className="block-item__info">
                  <span className="block-item__date">
                    {new Date(b.block_date + 'T12:00:00').toLocaleDateString('en-IN', {
                      day: '2-digit', month: 'short', year: 'numeric',
                    })}
                  </span>
                  <span className="block-item__time">
                    {b.start_time ? `${b.start_time} – ${b.end_time}` : 'Full day'}
                  </span>
                  {b.reason && <span className="block-item__reason">{b.reason}</span>}
                </div>
                <button
                  className="block-item__delete"
                  onClick={() => handleDeleteBlock(b)}
                  title="Remove block"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation modal */}
      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
