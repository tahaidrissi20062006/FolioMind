export type LangCode = 'en' | 'fr' | 'ar';
export type SearchScope = 'single' | 'all' | 'general';
export type ActiveTab = 'chat' | 'summary' | 'study' | 'search' | 'mindmap' | 'compare' | 'report'| 'notes';

export interface User {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
}

export interface FolderItem {
  id: string;
  name: string;
  color: string;
  document_count: number;
  created_at: string;
}

export interface ChatSessionItem {
  id: string;
  document_id: string | null;
  title: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface JobStatus {
  status: 'indexing' | 'ready' | 'cancelled' | 'error';
  percent: number;
  step: string;
}

export interface DocumentItem {
  id: string;
  folder_id?: string | null;
  title: string;
  total_pages: number;
  summary?: string;
  source_type?: 'pdf' | 'url';
  source_url?: string | null;
  created_at: string;
  job?: JobStatus;
}

export interface ArticlePageItem {
  page_number: number;
  content: string;
}

export interface SourceCitation {
  document_id?: string;
  document_title?: string;
  page_number: number;
  snippet: string;
  score: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  sources?: SourceCitation[];
  followups?: string[];
  modelUsed?: string;
  responseTime?: string;
  isError?: boolean;
}

export interface QuizItem {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  page_number: number;
  document_title?: string;
}

export interface FlashcardItem {
  front: string;
  back: string;
  page_number: number;
  document_title?: string;
}

export interface ExactSearchResult {
  document_id: string;
  document_title: string;
  page_number: number;
  match_count: number;
  snippet: string;
}

export interface MindMapLeaf {
  id: string;
  title: string;
  summary: string;
  page_number: number;
  document_title?: string;
}

export interface MindMapBranch {
  id: string;
  title: string;
  summary: string;
  page_number: number;
  document_title?: string;
  color: string;
  children: MindMapLeaf[];
}

export interface MindMapTree {
  title: string;
  summary: string;
  branches: MindMapBranch[];
}

export interface SavedMindMap {
  tree: MindMapTree;
  topic: string;
  language: string;
  created_at?: string | null;
}

export interface ComparisonRow {
  id: string;
  dimension: string;
  item_a_summary: string;
  doc_a: string;
  page_a: number;
  item_b_summary: string;
  doc_b: string;
  page_b: number;
  synthesis: string;
}

export interface EvidenceItem {
  id: string;
  claim: string;
  quote: string;
  document_title: string;
  page_number: number;
  stance: 'supporting' | 'contrasting' | 'nuance';
}

export interface ComparisonResult {
  title: string;
  overview: string;
  comparison_rows: ComparisonRow[];
  evidence_items: EvidenceItem[];
}
export interface ReportCitation {
  document_title: string;
  page_number: number;
}

export interface ReportSection {
  id: string;
  heading: string;
  content: string;
  citations: ReportCitation[];
}

export interface ReportReference {
  document_title: string;
  page_number: number;
  note: string;
}

export interface ResearchReport {
  title: string;
  abstract: string;
  sections: ReportSection[];
  conclusion: string;
  references: ReportReference[];
}
export interface NoteItem {
  id: string;
  document_id: string;
  document_title: string;
  page_number: number;
  title: string;
  content: string;
  tag: 'quote' | 'insight' | 'question' | 'reference';
  created_at: string;
}