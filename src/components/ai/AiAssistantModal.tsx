import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Mic,
  Send,
  X,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  Paperclip,
  FileText,
  CheckCircle2,
  Database,
  Image as ImageIcon,
} from 'lucide-react';
import { askGeminiAssistant, ChatMessage } from '../../lib/gemini';
import { startSpeechToText, stopSpeechToText, isSpeechSupported } from '../../lib/speech';
import { ActionPreviewCard } from './ActionPreviewCard';
import { useData } from '../../context/DataContext';
import { AiProposedAction } from '../../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_COMMANDS = [
  'How many verified students do I have?',
  'Show me all pending payment proofs.',
  'Show me all the students who have not submitted their assignments.',
  'Add COS101 lecture for Monday at 10 AM in Science Lecture Theatre',
  'Publish an announcement to all registered students: Departmental briefing tomorrow at 12 PM',
  'Change venue of COS101 to SLT',
  'Update the 100L syllabus details for COS101',
];

function formatToolLabel(tool: string, args: Record<string, any> = {}): string {
  switch (tool) {
    case 'upload_academic_material':
    case 'upload_note':
      return `Uploaded ${args.courseCode || ''} material (${args.topic || 'Document'})`;
    case 'update_note':
      return `Updated material for ${args.courseCode || ''}`;
    case 'delete_note':
      return `Deleted note (${args.id || ''})`;
    case 'add_timetable_class':
      return `Added ${args.courseCode || ''} (${args.dayOfWeek || ''} ${args.startTime || ''})`;
    case 'update_timetable_class':
      return `Updated timetable (${args.courseCode || ''})`;
    case 'delete_timetable_class':
      return `Removed timetable class`;
    case 'update_venue':
      return `Relocated ${args.courseCode || ''} to ${args.venueName || ''}`;
    case 'create_assignment':
      return `Created ${args.courseCode || ''} assignment: "${args.title || ''}"`;
    case 'update_assignment':
      return `Updated assignment details`;
    case 'delete_assignment':
      return `Deleted assignment record`;
    case 'publish_announcement':
      return `Published announcement: "${args.title || ''}"`;
    case 'delete_announcement':
      return `Deleted announcement`;
    case 'update_course_information':
      return `Updated ${args.courseCode || ''} course information`;
    case 'update_course_rep':
      return `Updated Course Representative profile`;
    case 'get_platform_stats':
      return `Queried central database metrics`;
    case 'get_registered_users':
      return `Queried registered user accounts`;
    case 'get_student_information':
      return `Fetched detailed student dossier`;
    case 'get_pending_payments':
      return `Retrieved pending payment proofs`;
    case 'get_assignment_submissions':
      return `Audited submissions & non-submitters`;
    case 'list_assignments':
      return `Inspected active assignments`;
    case 'list_notes':
      return `Inspected academic materials`;
    case 'list_timetable':
      return `Queried weekly timetable`;
    case 'list_venues':
      return `Queried lecture venues`;
    case 'list_courses':
      return `Retrieved 100L curriculum`;
    default:
      return `${tool.replace(/_/g, ' ')}`;
  }
}

export const AiAssistantModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { executeAiAction, refreshData } = useData();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hello Super Admin Divine. I am your UNICAL CS HUB Executive AI Agent powered by Gemini.\n\nI execute real database & storage operations: upload PDFs/images via the paperclip, inspect student dossiers & pending payments, track missing assignments, manage classes/venues, and update your Course Rep profile photo.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const [attachedFile, setAttachedFile] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    dataUrl: string;
    sizeFormatted: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      setSpeechError('Selected file exceeds 4 MB upload limit. Please select a smaller file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      const sizeKb = Math.round(file.size / 1024);
      const sizeFormatted = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${Math.max(1, sizeKb)} KB`;

      setSpeechError(null);
      setAttachedFile({
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        base64Data,
        dataUrl: result,
        sizeFormatted,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeAttachment = () => {
    setAttachedFile(null);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if ((!text && !attachedFile) || isThinking) return;

    setSpeechError(null);
    setInputValue('');

    const currentAttachment = attachedFile;
    setAttachedFile(null);

    const userMsg: ChatMessage = {
      id: 'msg-' + Date.now(),
      sender: 'user',
      text: text || (currentAttachment ? `Attached: ${currentAttachment.fileName}` : ''),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachmentName: currentAttachment?.fileName,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsThinking(true);

    try {
      const response = await askGeminiAssistant(
        text,
        messages,
        currentAttachment
          ? {
              fileName: currentAttachment.fileName,
              mimeType: currentAttachment.mimeType,
              base64Data: currentAttachment.base64Data,
            }
          : null
      );

      const assistantMsg: ChatMessage = {
        id: 'msg-' + (Date.now() + 1),
        sender: 'assistant',
        text: response.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        proposedAction: response.action || undefined,
        executedTools: response.executedTools || [],
        mutated: Boolean(response.mutated),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (response.mutated) {
        await refreshData();
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: 'msg-' + (Date.now() + 1),
          sender: 'assistant',
          text: err?.message || 'Connection error reaching the AI assistant backend.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleToggleVoice = () => {
    if (isRecording) {
      stopSpeechToText();
      setIsRecording(false);
      return;
    }

    if (!isSpeechSupported()) {
      setSpeechError('Speech recognition is unavailable in this browser. Type your command below.');
      return;
    }

    setSpeechError(null);
    setIsRecording(true);

    const started = startSpeechToText({
      onResult: (transcript, isFinal) => {
        setInputValue(transcript);
        if (isFinal) {
          setIsRecording(false);
          handleSendMessage(transcript);
        }
      },
      onError: (err) => {
        setSpeechError(err);
        setIsRecording(false);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });

    if (!started) {
      setIsRecording(false);
    }
  };

  const handleConfirmAction = async (action: AiProposedAction) => {
    const result = await executeAiAction(action);

    setMessages((prev) =>
      prev.map((msg) =>
        msg.proposedAction?.id === action.id
          ? {
              ...msg,
              proposedAction: {
                ...msg.proposedAction,
                status: result.success ? 'EXECUTED' : 'PENDING',
              },
            }
          : msg
      )
    );

    setMessages((prev) => [
      ...prev,
      {
        id: 'msg-' + Date.now(),
        sender: 'system',
        text: result.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);

    if (result.success) {
      await refreshData();
    }
  };

  const handleCancelAction = (action: AiProposedAction) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.proposedAction?.id === action.id
          ? {
              ...msg,
              proposedAction: { ...msg.proposedAction, status: 'CANCELLED' },
            }
          : msg
      )
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-navy-950/75 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] shadow-2xl w-full max-w-2xl h-[92dvh] sm:h-[82vh] flex flex-col overflow-hidden border border-black/10 dark:border-white/10">
        {/* Header */}
        <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-royal-900 text-white px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-royal-500/25 border border-royal-400/40 flex items-center justify-center text-royal-200 flex-shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-white text-sm sm:text-base truncate">
                  CS HUB AI Executive Agent
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase tracking-wider border border-emerald-400/30 flex items-center gap-1">
                  <Database className="w-2.5 h-2.5" />
                  Live Tools
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                Verified Admin Function Calling • Gemini Server Bridge
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 text-slate-200 hover:text-white hover:bg-white/20 flex items-center justify-center transition flex-shrink-0"
            aria-label="Close Assistant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Auth Notice Strip */}
        <div className="bg-royal-50/80 dark:bg-royal-950/40 border-b border-royal-100 dark:border-white/10 px-4 py-2 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-royal-600 dark:text-royal-400 flex-shrink-0" />
            <span className="truncate">Authenticated Super Admin Session • Real database writes</span>
          </div>
          <span className="text-[10px] font-bold text-royal-700 dark:text-royal-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full border border-royal-200 dark:border-white/10 hidden sm:inline flex-shrink-0">
            Verified Execution
          </span>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F2F2F7] dark:bg-navy-950/60">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'user'
                  ? 'items-end'
                  : msg.sender === 'system'
                  ? 'items-center'
                  : 'items-start'
              }`}
            >
              {msg.sender === 'system' ? (
                <div className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60 text-xs px-3.5 py-1.5 rounded-full my-1 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{msg.text}</span>
                </div>
              ) : (
                <div
                  className={`max-w-[85%] rounded-[20px] px-4 py-3 text-xs sm:text-sm shadow-xs ${
                    msg.sender === 'user'
                      ? 'bg-royal-600 text-white rounded-br-md'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-black/5 dark:border-white/10 rounded-bl-md'
                  }`}
                >
                  {msg.attachmentName && (
                    <div className="mb-2 pb-2 border-b border-white/20 flex items-center gap-1.5 text-[11px] font-medium text-royal-100">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{msg.attachmentName}</span>
                    </div>
                  )}

                  <p className="whitespace-pre-line leading-relaxed">{msg.text}</p>

                  {msg.executedTools && msg.executedTools.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-white/10 flex flex-wrap gap-1.5">
                      {msg.executedTools.map((t, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${
                            t.success
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/50'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>{formatToolLabel(t.tool, t.args)}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <span
                    className={`block text-[10px] mt-1.5 ${
                      msg.sender === 'user' ? 'text-royal-100/80 text-right' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              )}

              {msg.proposedAction && (
                <div className="w-full max-w-md mt-1">
                  <ActionPreviewCard
                    action={msg.proposedAction}
                    onConfirm={handleConfirmAction}
                    onCancel={handleCancelAction}
                  />
                </div>
              )}
            </div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 text-xs py-2.5 bg-white dark:bg-slate-900 px-4 rounded-2xl border border-black/5 dark:border-white/10 max-w-fit shadow-xs">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-royal-600 dark:text-royal-400" />
              <span>Running verified tools on backend…</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestion Pills */}
        <div className="px-3 py-2 bg-slate-100 dark:bg-slate-900 border-t border-black/5 dark:border-white/10 overflow-x-auto whitespace-nowrap scrollbar-none flex gap-1.5">
          {SAMPLE_COMMANDS.map((cmd, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(cmd)}
              className="text-[11px] bg-white dark:bg-slate-800 hover:bg-royal-50 dark:hover:bg-royal-950/60 hover:text-royal-700 dark:hover:text-royal-300 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/10 transition flex-shrink-0 ios-press"
            >
              {cmd}
            </button>
          ))}
        </div>

        {/* Attached File Chip */}
        {attachedFile && (
          <div className="px-4 py-2.5 bg-royal-50/90 dark:bg-royal-950/50 border-t border-royal-200/70 dark:border-royal-800/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-royal-900 dark:text-royal-100 font-medium truncate">
              {attachedFile.mimeType.startsWith('image/') ? (
                <img
                  src={attachedFile.dataUrl}
                  alt={attachedFile.fileName}
                  className="w-8 h-8 rounded-lg object-cover border border-royal-300/60 flex-shrink-0"
                />
              ) : (
                <FileText className="w-4 h-4 text-royal-600 dark:text-royal-400 shrink-0" />
              )}
              <span className="truncate">{attachedFile.fileName}</span>
              <span className="text-[10px] opacity-75">({attachedFile.sizeFormatted})</span>
            </div>
            <button
              onClick={removeAttachment}
              className="w-7 h-7 rounded-full hover:bg-royal-200/60 dark:hover:bg-royal-900 text-royal-700 dark:text-royal-300 flex items-center justify-center transition"
              title="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {speechError && (
          <div className="bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs px-4 py-2 border-t border-rose-200 dark:border-rose-800/50 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{speechError}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Input Composer */}
        <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-black/5 dark:border-white/10 flex items-center gap-2 pb-safe">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition flex-shrink-0 ios-press"
            title="Attach PDF, document, or image"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleVoice}
            className={`w-10 h-10 rounded-2xl flex items-center justify-center transition flex-shrink-0 ios-press ${
              isRecording
                ? 'bg-rose-600 text-white animate-pulse ring-2 ring-rose-400'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
            title={isRecording ? 'Listening… click to stop' : 'Speak instruction'}
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSendMessage();
            }}
            placeholder={
              isRecording
                ? 'Listening…'
                : attachedFile
                ? `Tell AI what to do with ${attachedFile.fileName}…`
                : 'Message CS HUB Agent…'
            }
            className="flex-1 min-w-0 min-h-[42px] bg-slate-100/90 dark:bg-slate-800 border border-slate-200/80 dark:border-white/10 rounded-2xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal-500 transition"
          />

          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={(!inputValue.trim() && !attachedFile) || isThinking}
            className="w-10 h-10 rounded-2xl bg-royal-600 hover:bg-royal-500 disabled:opacity-40 text-white flex items-center justify-center transition flex-shrink-0 shadow-sm ios-press"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
