import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Assignment } from '../types';
import { ApiSync } from '../lib/apiSync';
import { PageHeroBanner, IosModalSheet } from '../components/ui/IosPrimitives';
import {
  FileCheck2,
  Calendar,
  Clock,
  Plus,
  Trash2,
  Award,
  Search,
  Info,
  CheckCircle2,
  Upload,
  AlertCircle,
  Loader2,
  FileText,
  Download,
} from 'lucide-react';

export const AssignmentsPage: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const {
    assignments,
    submissions,
    createAssignment,
    deleteAssignment,
    submitAssignment,
    courses,
  } = useData();

  const [selectedCourseFilter, setSelectedCourseFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(
    assignments.length > 0 ? assignments[0] : null
  );

  // Admin create assignment modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCourse, setNewCourse] = useState('COS101');
  const [newTitle, setNewTitle] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newMaxScore, setNewMaxScore] = useState(20);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Student submission state
  const [subFile, setSubFile] = useState<{
    fileName: string;
    fileSize: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [isSubmittingWork, setIsSubmittingWork] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subSuccess, setSubSuccess] = useState<string | null>(null);

  const filteredAssignments = assignments
    .filter((a) => (selectedCourseFilter === 'ALL' ? true : a.courseCode === selectedCourseFilter))
    .filter(
      (a) =>
        a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.instructions.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  const mySubmission = selectedAssignment
    ? submissions.find(
        (s) => s.assignmentId === selectedAssignment.id && s.studentId === user?.id
      )
    : undefined;

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newInstructions.trim() || !newDueDate) {
      setCreateError('Please complete all required assignment fields.');
      return;
    }

    setCreateError(null);
    setIsCreating(true);
    try {
      const res = await createAssignment({
        courseCode: newCourse,
        title: newTitle.trim(),
        instructions: newInstructions.trim(),
        dueDate: newDueDate,
        maxScore: Number(newMaxScore) || 20,
        createdBy: user?.fullName || 'Course Rep',
      });

      if (res.success && res.record) {
        setShowCreateModal(false);
        setSelectedAssignment(res.record);
        setNewTitle('');
        setNewInstructions('');
        setNewDueDate('');
      } else {
        setCreateError(res.error || 'Failed to publish assignment.');
      }
    } catch (err: any) {
      setCreateError(err?.message || 'Error publishing assignment.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPageError(null);
    setDeletingId(id);
    try {
      const res = await deleteAssignment(id);
      if (res.success) {
        if (selectedAssignment?.id === id) {
          setSelectedAssignment(null);
        }
      } else {
        setPageError(res.error || 'Could not delete assignment.');
      }
    } catch (err: any) {
      setPageError(err?.message || 'Delete failed.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setSubError('Attachment must be under 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSubFile({
        fileName: file.name,
        fileSize: file.size > 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`,
        mimeType: file.type || 'application/pdf',
        base64: reader.result as string,
      });
      setSubError(null);
      setSubSuccess(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment || !user || !subFile) return;

    setSubError(null);
    setSubSuccess(null);
    setIsSubmittingWork(true);
    try {
      const res = await submitAssignment({
        assignmentId: selectedAssignment.id,
        studentId: user.id,
        studentName: user.fullName,
        matricNumber: user.matricNumber,
        fileName: subFile.fileName,
        fileSize: subFile.fileSize,
        fileUrl: subFile.base64,
        fileBase64: subFile.base64,
        mimeType: subFile.mimeType,
      });

      if (res.success) {
        setSubSuccess('Assignment uploaded and confirmed on server.');
        setSubFile(null);
      } else {
        setSubError(res.error || 'Upload failed. Your selected file has been kept.');
      }
    } catch (err: any) {
      setSubError(err?.message || 'Submission upload failed.');
    } finally {
      setIsSubmittingWork(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      <PageHeroBanner
        badge={
          <>
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Departmental Coursework</span>
          </>
        }
        title="Course Assignments & Tasks"
        subtitle="View continuous assessment tasks, deadlines, and submit solutions directly across all 7 courses."
        rightSlot={
          isAdmin ? (
            <button
              onClick={() => {
                setCreateError(null);
                setShowCreateModal(true);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-bold text-xs shadow-sm transition ios-press"
            >
              <Plus className="w-4 h-4" />
              <span>Give Assignment</span>
            </button>
          ) : undefined
        }
      />

      {pageError && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="ios-surface p-3 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto w-full md:w-auto scrollbar-none pb-1 md:pb-0">
          <button
            onClick={() => setSelectedCourseFilter('ALL')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ios-press ${
              selectedCourseFilter === 'ALL'
                ? 'bg-royal-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All ({assignments.length})
          </button>
          {courses.map((c) => {
            const count = assignments.filter((a) => a.courseCode === c.code).length;
            const isSelected = selectedCourseFilter === c.code;
            return (
              <button
                key={c.code}
                onClick={() => setSelectedCourseFilter(c.code)}
                className={`min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ios-press ${
                  isSelected
                    ? 'bg-royal-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{c.code}</span>
                {count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="w-full md:w-64 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search assignments…"
            className="w-full min-h-[40px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500"
          />
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left List */}
        <div className="lg:col-span-2 space-y-3">
          {filteredAssignments.length === 0 ? (
            <div className="ios-surface p-12 text-center">
              <FileCheck2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">No assignments found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                New continuous assessment assignments will appear here once published.
              </p>
            </div>
          ) : (
            filteredAssignments.map((assign) => {
              const isSelected = selectedAssignment?.id === assign.id;
              const isDueSoon = new Date(assign.dueDate).getTime() - Date.now() < 3 * 86400000;
              const userDone = submissions.some(
                (s) => s.assignmentId === assign.id && s.studentId === user?.id
              );

              return (
                <div
                  key={assign.id}
                  onClick={() => {
                    setSelectedAssignment(assign);
                    setSubError(null);
                    setSubSuccess(null);
                  }}
                  className={`ios-surface p-5 cursor-pointer transition flex flex-col justify-between ${
                    isSelected
                      ? 'border-royal-500 ring-2 ring-royal-500/20'
                      : 'hover:border-royal-300 dark:hover:border-royal-600/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[11px] bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2.5 py-0.5 rounded-lg">
                          {assign.courseCode}
                        </span>
                        {userDone && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Submitted
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold flex items-center gap-1 ${
                            isDueSoon
                              ? 'text-rose-600 dark:text-rose-400 font-bold'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Due {new Date(assign.dueDate).toLocaleDateString()}
                        </span>
                        {isAdmin && (
                          <button
                            onClick={(e) => handleDelete(assign.id, e)}
                            disabled={deletingId === assign.id}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition"
                            title="Delete Assignment"
                          >
                            {deletingId === assign.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
                      {assign.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line line-clamp-3 mb-3 leading-relaxed">
                      {assign.instructions}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1 font-semibold text-royal-700 dark:text-royal-400">
                      <Award className="w-3.5 h-3.5" />
                      {assign.maxScore} Marks
                    </span>
                    <span className="text-royal-600 dark:text-royal-400 font-semibold">
                      {isSelected ? 'Viewing Details' : 'Open Details →'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Col: Detail + Student Upload */}
        <div>
          {selectedAssignment ? (
            <div className="ios-surface p-6 space-y-4 sticky top-24">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[11px] bg-royal-100 dark:bg-royal-950/70 text-royal-800 dark:text-royal-300 px-2.5 py-0.5 rounded-lg">
                  {selectedAssignment.courseCode}
                </span>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-lg border border-emerald-200/70 dark:border-emerald-800/50">
                  {selectedAssignment.maxScore} Marks
                </span>
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                  {selectedAssignment.title}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Posted {new Date(selectedAssignment.createdAt).toLocaleDateString()}</span>
                  <span>•</span>
                  <span>{selectedAssignment.createdBy}</span>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-4 border border-slate-200/70 dark:border-white/10 text-xs space-y-2">
                <div className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                  Questions / Instructions
                </div>
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {selectedAssignment.instructions}
                </p>
              </div>

              <div className="bg-amber-50/90 dark:bg-amber-950/40 rounded-2xl p-3.5 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Submission Deadline</div>
                  <div className="font-semibold">
                    {new Date(selectedAssignment.dueDate).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Student Submission Panel */}
              {!isAdmin && (
                <div className="pt-3 border-t border-slate-100 dark:border-white/10 space-y-3">
                  <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Your Online Submission
                  </div>

                  {mySubmission ? (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Submitted</span>
                        </span>
                        {mySubmission.grade !== undefined && (
                          <span className="font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-lg">
                            {mySubmission.grade} / {selectedAssignment.maxScore}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                        <span className="flex items-center gap-1.5 truncate">
                          <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{mySubmission.fileName}</span>
                        </span>
                        {mySubmission.fileUrl && (
                          <a
                            href={ApiSync.getAuthorizedFileUrl(mySubmission.fileUrl)}
                            download={mySubmission.fileName}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-royal-600 dark:text-royal-400 font-semibold flex-shrink-0 hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>File</span>
                          </a>
                        )}
                      </div>
                      {mySubmission.feedback && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-emerald-200/50 dark:border-emerald-800/40">
                          Feedback: {mySubmission.feedback}
                        </div>
                      )}
                    </div>
                  ) : null}

                  {subError && (
                    <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>{subError}</span>
                    </div>
                  )}

                  {subSuccess && (
                    <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                      <span>{subSuccess}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmitWork} className="space-y-2.5">
                    <label className="cursor-pointer block p-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-royal-500 text-center text-xs transition bg-slate-50/60 dark:bg-slate-800/40">
                      <Upload className="w-4 h-4 text-royal-600 dark:text-royal-400 mx-auto mb-1" />
                      <span className="font-semibold text-slate-700 dark:text-slate-200 block truncate">
                        {subFile ? `${subFile.fileName} (${subFile.fileSize})` : 'Attach PDF / DOCX (Max 4MB)'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </label>
                    {subFile && (
                      <button
                        type="submit"
                        disabled={isSubmittingWork}
                        className="w-full min-h-[44px] rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50 ios-press"
                      >
                        {isSubmittingWork && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isSubmittingWork ? 'Uploading Submission…' : 'Upload Assignment File'}</span>
                      </button>
                    )}
                  </form>
                </div>
              )}

              <div className="bg-royal-50/70 dark:bg-royal-950/40 rounded-2xl p-3.5 border border-royal-100 dark:border-royal-800/50 text-xs text-royal-950 dark:text-royal-200 flex items-start gap-2">
                <Info className="w-4 h-4 text-royal-600 dark:text-royal-400 flex-shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  You can upload digital scripts above or hand in physical hardcopies when instructed by the lecturer.
                </p>
              </div>
            </div>
          ) : (
            <div className="ios-surface p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Select an assignment from the list to view complete instructions and deadlines.
            </div>
          )}
        </div>
      </div>

      {/* Create Assignment Sheet */}
      {isAdmin && (
        <IosModalSheet
          isOpen={showCreateModal}
          onClose={() => !isCreating && setShowCreateModal(false)}
          title="Give New Assignment"
          subtitle="Published directly to the central database for all students"
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleCreateAssignment} className="space-y-3.5 text-xs">
            {createError && (
              <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 p-3 rounded-2xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{createError}</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Course</label>
              <select
                value={newCourse}
                onChange={(e) => setNewCourse(e.target.value)}
                className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assignment Title / Topic
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Assignment 1: Measures of Dispersion & Variance"
                required
                className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Detailed Questions / Instructions
              </label>
              <textarea
                rows={5}
                value={newInstructions}
                onChange={(e) => setNewInstructions(e.target.value)}
                placeholder="Type assignment questions, guidelines, and reference notes..."
                required
                className="w-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Submission Deadline
                </label>
                <input
                  type="datetime-local"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Maximum Marks
                </label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={newMaxScore}
                  onChange={(e) => setNewMaxScore(Number(e.target.value))}
                  required
                  className="w-full min-h-[44px] bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-2xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-royal-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
              <button
                type="button"
                disabled={isCreating}
                onClick={() => setShowCreateModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold ios-press"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="min-h-[44px] px-5 py-2 rounded-2xl bg-royal-600 hover:bg-royal-500 text-white font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50 ios-press"
              >
                {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isCreating ? 'Publishing…' : 'Publish to Students'}</span>
              </button>
            </div>
          </form>
        </IosModalSheet>
      )}
    </div>
  );
};
