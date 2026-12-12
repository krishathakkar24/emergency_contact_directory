import React, { useState, useEffect } from 'react';
import { Submission } from '../types';
import { fetchSubmissions, updateSubmissionStatus } from '../lib/supabase';
import { useTranslation } from '../translations';

interface AdminModalProps {
  onClose: () => void;
  onListingApproved: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  onClose,
  onListingApproved,
}) => {
  const { t, getCategoryLabel, getRegionLabel, language } = useTranslation();

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const data = await fetchSubmissions();
      setSubmissions(data);
    } catch {
      setFeedback(t.submitForm.somethingWrong);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
  }, []);

  const handleAction = async (id: string, action: 'approved' | 'rejected') => {
    setActioningId(id);
    setFeedback(null);
    try {
      const res = await updateSubmissionStatus(id, action);
      if (res.success) {
        setFeedback(
          action === 'approved'
            ? t.admin.approvedSuccess
            : t.admin.rejectedSuccess
        );
        await loadSubmissions();
        if (action === 'approved') {
          onListingApproved();
        }
      } else {
        setFeedback(res.error || t.submitForm.somethingWrong);
      }
    } catch {
      setFeedback(t.submitForm.somethingWrong);
    } finally {
      setActioningId(null);
    }
  };

  const pendingSubmissions = submissions.filter((s) => s.status === 'pending');
  const pastSubmissions = submissions.filter((s) => s.status !== 'pending');

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const locale = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-GB';
      return d.toLocaleDateString(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl bg-surface-container-lowest rounded-2xl p-6 shadow-xl border border-outline-variant/30 text-on-surface my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20 shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary text-[24px]">
              admin_panel_settings
            </span>
            <div>
              <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface">
                {t.admin.queueTitle}
              </h3>
              <p className="font-body-sm text-xs text-outline">
                {t.admin.queueSubtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-outline hover:text-on-surface p-1 rounded-lg cursor-pointer"
          >
            ✕
          </button>
        </div>

        {feedback && (
          <div className="mt-3 p-3 rounded-xl bg-primary/10 text-primary text-xs font-semibold flex items-center justify-between shrink-0">
            <span>{feedback}</span>
            <button onClick={() => setFeedback(null)} className="text-outline text-sm cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Content list */}
        <div className="flex-1 overflow-y-auto pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-headline-sm text-xs uppercase font-bold text-outline">
              {t.admin.pendingReviewTab} ({pendingSubmissions.length})
            </h4>
          </div>

          {loading ? (
            <div className="text-center py-8 text-on-surface-variant text-xs">
              <div className="inline-block w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mb-2"></div>
              <p>{t.hero.searching}</p>
            </div>
          ) : pendingSubmissions.length === 0 ? (
            <div className="text-center py-8 text-on-surface-variant bg-surface rounded-xl border border-outline-variant/20">
              <span className="material-symbols-outlined text-primary text-[32px] mb-1">
                check_circle
              </span>
              <p className="font-semibold text-xs text-on-surface">{t.admin.noPendingTitle}</p>
              <p className="text-[11px] text-outline mt-0.5">{t.admin.noPendingDesc}</p>
            </div>
          ) : (
            pendingSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="p-4 rounded-xl border border-outline-variant/30 bg-surface flex flex-col gap-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-label-badge text-xs px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold">
                        {getCategoryLabel(sub.category)}
                      </span>
                      <span className="font-body-sm text-xs font-semibold text-on-surface-variant">
                        {getRegionLabel(sub.region)}
                      </span>
                      <span className="font-mono text-[10px] text-outline">
                        {formatDate(sub.created_at)}
                      </span>
                    </div>
                    <h5 className="font-headline-sm text-sm font-bold text-on-surface">
                      {sub.resource_name || sub.name}
                    </h5>
                    {sub.description && (
                      <p className="font-body-sm text-xs text-on-surface-variant mt-1">
                        {sub.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-surface-container-low p-2.5 rounded-lg border border-outline-variant/20">
                  <div>
                    <span className="text-outline block text-[10px] font-bold uppercase">
                      {t.submitForm.phone}
                    </span>
                    <span className="font-semibold text-on-surface">{sub.phone}</span>
                  </div>
                  <div>
                    <span className="text-outline block text-[10px] font-bold uppercase">
                      {t.submitForm.operatingHours}
                    </span>
                    <span className="font-medium text-on-surface">
                      {sub.operating_hours || '24/7'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-outline block text-[10px] font-bold uppercase">
                      {t.submitForm.address}
                    </span>
                    <span className="font-medium text-on-surface">{sub.address}</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-outline-variant/15">
                  <button
                    disabled={actioningId === sub.id}
                    onClick={() => handleAction(sub.id, 'rejected')}
                    className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-error-container hover:text-on-error-container text-on-surface font-action-button text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {t.admin.rejectButton}
                  </button>
                  <button
                    disabled={actioningId === sub.id}
                    onClick={() => handleAction(sub.id, 'approved')}
                    className="px-4 py-1.5 rounded-lg bg-primary text-on-primary font-action-button text-xs font-semibold hover:bg-primary-container transition-colors disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">check</span>
                    <span>{t.admin.approveButton}</span>
                  </button>
                </div>
              </div>
            ))
          )}

          {pastSubmissions.length > 0 && (
            <div className="mt-6 pt-4 border-t border-outline-variant/20">
              <h4 className="font-headline-sm text-xs uppercase font-bold text-outline mb-2">
                {t.admin.pastDecisionsTab} ({pastSubmissions.length})
              </h4>
              <div className="space-y-1.5">
                {pastSubmissions.slice(0, 5).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-surface text-xs text-on-surface-variant border border-outline-variant/20"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-semibold text-on-surface truncate">
                        {sub.resource_name || sub.name}
                      </span>
                      <span className="text-outline text-[11px] shrink-0">
                        ({getCategoryLabel(sub.category)})
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] shrink-0 ${
                        sub.status === 'approved'
                          ? 'bg-primary/15 text-primary'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      {sub.status === 'approved' ? t.mySubmissions.statusApproved : t.mySubmissions.statusRejected}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
