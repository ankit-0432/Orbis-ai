import { useRef, useState } from "react";
import {
  FileText,
  MessageSquare,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { DocumentItem, RagChunkRef } from "../types";
import { api } from "../lib/api";

interface DocumentsViewProps {
  documents: DocumentItem[];
  onRefreshDocuments: () => Promise<void>;
  onAskAboutDocument: (filename: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsView({
  documents,
  onRefreshDocuments,
  onAskAboutDocument,
}: DocumentsViewProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<RagChunkRef[] | null>(null);
  const [inspectDoc, setInspectDoc] = useState<DocumentItem | null>(null);
  const [chunks, setChunks] = useState<Array<{ id: string; chunk_index: number; content: string }>>([]);
  const [loadingChunks, setLoadingChunks] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setMessage(null);
    let successCount = 0;
    let lastError = "";

    for (const file of Array.from(files)) {
      try {
        await api.uploadDocument(file);
        successCount += 1;
      } catch (err) {
        lastError = err instanceof Error ? err.message : `Failed to upload ${file.name}`;
      }
    }

    await onRefreshDocuments();
    setUploading(false);
    if (successCount > 0 && !lastError) {
      setMessage({
        type: "ok",
        text: `Indexed ${successCount} ${successCount === 1 ? "document" : "documents"} for retrieval-augmented chat.`,
      });
    } else if (lastError) {
      setMessage({ type: "err", text: lastError });
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    try {
      await api.deleteDocument(doc.id);
      if (inspectDoc?.id === doc.id) {
        setInspectDoc(null);
        setChunks([]);
      }
      await onRefreshDocuments();
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Delete failed." });
    }
  };

  const handleInspect = async (doc: DocumentItem) => {
    setInspectDoc(doc);
    setLoadingChunks(true);
    try {
      const res = await api.getDocumentChunks(doc.id);
      setChunks(res.chunks);
    } catch {
      setChunks([]);
    } finally {
      setLoadingChunks(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await api.searchDocuments(searchQuery.trim(), 5);
      setSearchResults(res.chunks);
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Search failed." });
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-5 sm:px-8 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Documents &amp; RAG
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Upload PDF, DOCX, TXT, or code files. Orbis chunks, embeds, and cites them during chat.
            </p>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {documents.length} files ·{" "}
            {documents.reduce((acc, d) => acc + d.chunk_count, 0)} indexed chunks
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleUploadFiles(e.dataTransfer.files);
          }}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            dragging
              ? "border-blue-500 bg-blue-500/5"
              : "border-slate-300 dark:border-[#1d2842] bg-white dark:bg-[#0b1120]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.ts,.js,.html,.css"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
              e.target.value = "";
            }}
            className="hidden"
          />
          <Upload className="w-7 h-7 mx-auto text-blue-600 dark:text-blue-400 mb-3" />
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {uploading ? "Extracting text and building embeddings..." : "Drop files here or choose from your computer"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Supports PDF, DOCX, TXT, MD, CSV, JSON, Python, and TypeScript up to 10 MB per file.
          </p>
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white disabled:opacity-50 transition-all cursor-pointer"
          >
            {uploading ? "Processing..." : "Select Files"}
          </button>
        </div>

        {message && (
          <div
            className={`px-4 py-3 rounded-xl text-sm border ${
              message.type === "ok"
                ? "border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-200"
                : "border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-200"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Retrieval Test Bar */}
        {documents.length > 0 && (
          <div className="space-y-4">
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Test semantic retrieval across your uploaded documents..."
                  className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="px-4 h-10 rounded-xl text-sm font-medium bg-slate-900 dark:bg-[#17233f] text-white hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {searching ? "Searching..." : "Test Search"}
              </button>
            </form>

            {searchResults && (
              <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] divide-y divide-slate-200 dark:divide-[#1d2842]">
                <div className="flex items-center justify-between px-4 py-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>
                    {searchResults.length} matching {searchResults.length === 1 ? "excerpt" : "excerpts"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchResults(null)}
                    className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <div className="p-4 text-sm text-slate-500 dark:text-slate-400">
                    No matching passages found. Try a broader query.
                  </div>
                ) : (
                  searchResults.map((chunk) => (
                    <div key={chunk.chunk_id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {chunk.filename}
                        </span>
                        <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                          Chunk {chunk.chunk_index + 1} · score {chunk.score.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {chunk.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* Documents Table */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden">
          {documents.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="w-8 h-8 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Your knowledge base is empty
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Upload a PDF, Word document, or text note above to start asking grounded questions.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1d2842] text-left text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-medium">Document</th>
                    <th className="py-3 px-4 font-medium">Index</th>
                    <th className="py-3 px-4 font-medium text-right">Chunks</th>
                    <th className="py-3 px-4 font-medium text-right">Size</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1d2842]">
                  {documents.map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#111a2e]/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleInspect(doc)}
                          className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 text-left cursor-pointer"
                        >
                          {doc.filename}
                        </button>
                        <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          {doc.char_count.toLocaleString()} characters
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {doc.embedding_model === "gemini-embedding-2"
                          ? "Vector + lexical"
                          : "Lexical index"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {doc.chunk_count}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatBytes(doc.size_bytes)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onAskAboutDocument(doc.filename)}
                            title="Ask in chat"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(doc)}
                            title="Delete document"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Chunk Inspector Modal */}
      {inspectDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#1d2842]">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {inspectDoc.filename}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {inspectDoc.chunk_count} extracted chunks · {inspectDoc.embedding_model}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingChunks ? (
                <p className="text-sm text-slate-500">Loading chunks...</p>
              ) : (
                chunks.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e]"
                  >
                    <div className="text-xs font-mono text-blue-600 dark:text-blue-400 mb-1.5">
                      Chunk {c.chunk_index + 1}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {c.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
