import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ApiSync } from '../lib/apiSync';
import { PaymentStatusBadge } from '../components/common/PaymentStatusBadge';
import { PageHeroBanner, IosModalSheet } from '../components/ui/IosPrimitives';
import {
  CreditCard,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Building2,
  Upload,
  Image as ImageIcon,
  Eye,
  Trash2,
  Loader2,
} from 'lucide-react';

interface Props {
  onNavigateToNotes: () => void;
}

export const PaymentPage: React.FC<Props> = ({ onNavigateToNotes }) => {
  const { user, markPaymentPending } = useAuth();
  const { payments, submitPayment, refreshData } = useData();

  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [bankName, setBankName] = useState('OPay');
  const [transactionRef, setTransactionRef] = useState('');
  const [proofImageBase64, setProofImageBase64] = useState<string | null>(null);
  const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const myPayments = payments.filter(
    (p) => p.studentId === user?.id || (user?.email && p.studentEmail?.toLowerCase() === user.email.toLowerCase())
  );
  const latestPayment = myPayments[0];
  const currentStatus = user?.paymentStatus || 'UNPAID';

  const handleCopyAccount = () => {
    navigator.clipboard.writeText('08139651907');
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorBanner('Please select an image file (PNG, JPG, JPEG, WEBP).');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setErrorBanner('Image file size should be less than 3MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProofImageBase64(reader.result as string);
      setErrorBanner(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!senderName.trim() || !bankName.trim() || !transactionRef.trim()) {
      setErrorBanner('Please fill in all payment submission details.');
      return;
    }

    const duplicate = payments.some(
      (p) => p.transactionReference.trim().toUpperCase() === transactionRef.trim().toUpperCase()
    );
    if (duplicate) {
      setErrorBanner('This transaction reference has already been submitted.');
      return;
    }

    setErrorBanner(null);
    setSuccessBanner(false);
    setIsSubmitting(true);

    try {
      const res = await submitPayment({
        studentId: user.id,
        studentEmail: user.email,
        studentName: user.fullName,
        matricNumber: user.matricNumber,
        amount: 1000,
        senderName: senderName.trim(),
        bankName: bankName.trim(),
        transactionReference: transactionRef.trim(),
        proofImageUrl: proofImageBase64 || undefined,
      });

      if (res.success) {
        markPaymentPending();
        await refreshData();
        setSuccessBanner(true);
        setTransactionRef('');
        setProofImageBase64(null);
      } else {
        setErrorBanner(res.error || 'Failed to upload payment proof. Your inputs and screenshot were preserved.');
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Error submitting payment reference.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resolveViewUrl = (url: string) =>
    url.startsWith('data:') ? url : ApiSync.getAuthorizedFileUrl(url);

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <CreditCard className="w-3.5 h-3.5" />
            <span>One-Time Access Fee</span>
          </>
        }
        title="₦1,000 Departmental Access Dues"
        subtitle="Direct OPay transfer to the 100L Course Representative for permanent lecture notes access."
        rightSlot={<PaymentStatusBadge status={currentStatus} size="lg" />}
      />

      {currentStatus === 'APPROVED' ? (
        <div className="bg-emerald-50/95 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 rounded-[24px] p-6 text-emerald-950 dark:text-emerald-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-base">Payment Verified & Approved</h3>
              <p className="text-xs opacity-90 mt-0.5">
                Approved by <strong>{latestPayment?.approvedBy || 'Course Rep Divine Inyang'}</strong>. All 7 course notes are unlocked.
              </p>
            </div>
          </div>
          <button
            onClick={onNavigateToNotes}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-sm transition whitespace-nowrap flex items-center justify-center gap-2 ios-press"
          >
            <span>Open Course Notes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : currentStatus === 'PENDING' ? (
        <div className="bg-amber-50/95 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded-[24px] p-6 text-amber-950 dark:text-amber-200 shadow-sm flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
            <Clock className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-base">Payment Verification in Progress</h3>
            <p className="text-xs opacity-90 mt-1 leading-relaxed">
              Your ₦1,000 submission (Ref: <strong className="font-mono">{latestPayment?.transactionReference}</strong>) is awaiting admin confirmation. Notes unlock immediately once verified.
            </p>
          </div>
        </div>
      ) : currentStatus === 'REJECTED' ? (
        <div className="bg-rose-50/95 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 rounded-[24px] p-6 text-rose-950 dark:text-rose-200 shadow-sm flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
            <XCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-base">Payment Could Not Be Verified</h3>
            <p className="text-xs opacity-90 mt-1 leading-relaxed">
              Reason: <strong>{latestPayment?.rejectionReason || 'Transaction could not be confirmed in OPay history.'}</strong>. Please resubmit with your valid receipt below.
            </p>
          </div>
        </div>
      ) : null}

      {/* Bank Transfer Card */}
      <div className="ios-surface p-4 sm:p-8">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-royal-600 dark:text-royal-400 mb-1">
          Official Bank Transfer Details
        </h2>
        <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-5 sm:mb-6">
          Transfer Exactly ₦1,000 to the Representative
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 mb-6">
          <div className="bg-slate-50/90 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200/70 dark:border-white/10">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Bank
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-royal-600 dark:text-royal-400 flex-shrink-0" />
              <span>OPay</span>
            </div>
          </div>

          <div className="bg-slate-50/90 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Account Number
              </div>
              <div className="font-mono text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-wider">
                08139651907
              </div>
            </div>
            <button
              onClick={handleCopyAccount}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 text-xs font-semibold flex-shrink-0 ios-press ${
                copied
                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 shadow-xs'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-royal-600 dark:text-royal-400" />}
              <span className="text-[11px]">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="bg-slate-50/90 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200/70 dark:border-white/10">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Account Name
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Divine Christopher Inyang
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Course Representative</div>
          </div>
        </div>

        <div className="bg-royal-50/70 dark:bg-royal-950/40 rounded-2xl p-4 border border-royal-100 dark:border-royal-800/50 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
          <div className="font-bold text-royal-950 dark:text-royal-200 mb-1">Payment Instructions</div>
          <p>1. Transfer <strong>₦1,000</strong> to <strong>08139651907 (OPay — Divine Christopher Inyang)</strong>.</p>
          <p>2. Copy the <strong>Transaction Reference / Session ID</strong> from your receipt.</p>
          <p>3. Attach your receipt screenshot and submit the form below.</p>
        </div>
      </div>

      {/* Submission Form */}
      {currentStatus !== 'APPROVED' && (
        <div className="ios-surface p-4 sm:p-8">
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white mb-1">
            Submit Transaction Details
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Attach your receipt screenshot and reference so the Course Rep can confirm your payment.
          </p>

          {successBanner && (
            <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>Payment proof saved to server! Status is now PENDING verification.</span>
            </div>
          )}

          {errorBanner && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorBanner}</span>
            </div>
          )}

          <form onSubmit={handleSubmitPayment} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Sender Account Name
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Name on your bank account"
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Bank Transferred From
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. OPay, Kuda, Access Bank"
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Transaction Reference / Session ID
              </label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="e.g. OPAY_TX_10928374"
                required
                className="w-full min-h-[44px] font-mono bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Proof of Payment Screenshot
              </label>
              <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-royal-400 rounded-2xl p-4 bg-slate-50/70 dark:bg-slate-800/40 transition">
                {proofImageBase64 ? (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={proofImageBase64}
                        alt="Proof Preview"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-300 dark:border-white/10 shadow-xs cursor-pointer"
                        onClick={() => setViewingProofUrl(proofImageBase64)}
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Receipt Attached</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Tap View to inspect image
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingProofUrl(proofImageBase64)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-royal-100 dark:bg-royal-950/70 text-royal-700 dark:text-royal-300 font-semibold text-xs flex items-center gap-1 transition ios-press"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProofImageBase64(null)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold text-xs flex items-center gap-1 transition ios-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="cursor-pointer flex flex-col items-center justify-center gap-2 py-3">
                    <div className="w-11 h-11 rounded-2xl bg-royal-100 dark:bg-royal-950/70 text-royal-600 dark:text-royal-400 flex items-center justify-center">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <span className="font-bold text-royal-600 dark:text-royal-400 hover:underline">Choose screenshot</span>
                      <p className="text-[11px] text-slate-400 mt-0.5">PNG, JPG, WEBP up to 3MB</p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-3 px-4 rounded-2xl text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ios-press"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{isSubmitting ? 'Uploading Payment Proof…' : 'Submit ₦1,000 Payment for Verification'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History */}
      {myPayments.length > 0 && (
        <div className="ios-surface p-4 sm:p-6">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3.5">Payment Submission History</h3>
          {/* Mobile stacked cards */}
          <div className="space-y-3 sm:hidden">
            {myPayments.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-white/10 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">₦{p.amount} • {p.bankName}</span>
                  <PaymentStatusBadge status={p.status} size="sm" />
                </div>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                  Ref: {p.transactionReference}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{new Date(p.createdAt).toLocaleDateString()}</span>
                  {p.proofImageUrl && (
                    <button
                      type="button"
                      onClick={() => setViewingProofUrl(resolveViewUrl(p.proofImageUrl!))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 font-semibold border border-royal-200/70 dark:border-royal-800/50 transition ios-press"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View Receipt</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop/Tablet table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase font-bold text-[10px] border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Bank</th>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Receipt</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {myPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200">{p.bankName}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {p.transactionReference}
                    </td>
                    <td className="py-3 px-3">
                      {p.proofImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setViewingProofUrl(resolveViewUrl(p.proofImageUrl!))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-700 dark:text-royal-300 font-semibold text-[11px] border border-royal-200/70 dark:border-royal-800/50 transition ios-press"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">None</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">₦{p.amount}</td>
                    <td className="py-3 px-3">
                      <PaymentStatusBadge status={p.status} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receipt Lightbox */}
      <IosModalSheet
        isOpen={Boolean(viewingProofUrl)}
        onClose={() => setViewingProofUrl(null)}
        title="Transfer Receipt Screenshot"
        maxWidth="max-w-lg"
      >
        {viewingProofUrl && (
          <div className="space-y-4">
            <div className="p-3 bg-slate-900 rounded-2xl flex items-center justify-center max-h-[65vh] overflow-auto">
              <img
                src={viewingProofUrl}
                alt="Transfer Receipt"
                className="max-w-full max-h-[60vh] object-contain rounded-xl"
              />
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setViewingProofUrl(null)}
                className="min-h-[42px] px-5 py-2 bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs rounded-2xl transition ios-press"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </IosModalSheet>
    </div>
  );
};
