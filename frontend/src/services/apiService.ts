import axios from 'axios';

/** Same-origin `/api` uses Vite dev proxy (vite.config) or production nginx. Set VITE_API_URL only for a separate API host. */
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// No default Content-Type: setting JSON globally breaks multipart uploads (avatar/images).
const api = axios.create({
  baseURL: API_BASE_URL,
});

/** Backend errorHandler sends `{ error: string }`; some routes use `message`. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { message?: string; error?: string } };
    message?: string;
  };
  const d = err?.response?.data;
  return String(d?.message || d?.error || err?.message || fallback);
}

// Add request interceptor to include auth token + correct Content-Type
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const data = config.data;
    if (data instanceof FormData) {
      delete (config.headers as Record<string, unknown>)['Content-Type'];
    } else if (
      data !== undefined &&
      data !== null &&
      typeof data === 'object' &&
      !(data instanceof URLSearchParams) &&
      !(typeof Blob !== 'undefined' && data instanceof Blob)
    ) {
      (config.headers as Record<string, string>)['Content-Type'] = 'application/json';
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/** Clears default JSON Content-Type so FormData gets multipart boundary (fixes avatar/image uploads). */
const multipartFormDataConfig = {
  transformRequest: [
    (data: unknown, headers: Record<string, unknown>) => {
      if (data instanceof FormData) {
        if (headers && typeof (headers as { delete?: (k: string) => void }).delete === 'function') {
          (headers as { delete: (k: string) => void }).delete('Content-Type');
        } else {
          delete (headers as Record<string, string>)['Content-Type'];
        }
      }
      return data;
    },
  ],
};

// Add response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid, clear storage and redirect to login
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export interface Post {
  id: string;
  title: string;
  content: string;
  authorId: string;
  communityId: string;
  type?: 'discussion' | 'case_study' | 'tool_review' | 'question' | 'link' | 'poll';
  postType?: 'discussion' | 'case_study' | 'tool_review';
  linkUrl?: string | null;
  pollOptions?: unknown;
  pollEndsAt?: string | null;
  pollVoteCounts?: number[];
  userPollVoteIndex?: number | null;
  pollClosed?: boolean;
  specialty?: string;
  patientAge?: number;
  procedureType?: string;
  attachments: Attachment[];
  votes: Vote[];
  comments?: Comment[];
  tags?: Array<{
    id: string;
    tag: CommunityTag;
  }>;
  createdAt: string;
  updatedAt: string;
  author: User;
  community: Community;
  // Derived fields from API transforms
  voteScore?: number;
  upvotes?: number;
  downvotes?: number;
  userVote?: 'upvote' | 'downvote' | null;
  commentsCount?: number;
  _count?: { comments: number; votes: number };
  // Moderation fields
  isLocked?: boolean;
  isPinned?: boolean;
  isDeleted?: boolean;
}

export interface Comment {
  id: string;
  content: string;
  authorId: string;
  postId: string;
  parentId?: string;
  votes: Vote[];
  replies: Comment[];
  createdAt: string;
  updatedAt: string;
  author: User;
  // Derived/optional fields used by UI
  isDeleted?: boolean;
  voteScore?: number;
  upvotes?: number;
  downvotes?: number;
  userVote?: 'upvote' | 'downvote' | null;
  _count?: { replies: number; votes: number };
  post?: { 
    id: string; 
    title: string;
    community?: {
      id: string;
      name: string;
      slug: string;
    };
  };
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string;
  rules?: string;
  profileImage?: string;
  bannerImage?: string;
  ownerId?: string;
  owner?: {
    id: string;
    username: string;
    firstName?: string;
    lastName?: string;
    specialty?: string;
    profileImage?: string;
    isVerifiedPhysician?: boolean;
    isVerifiedFounder?: boolean;
  };
  moderators?: Array<{ 
    userId: string; 
    role: string;
    user?: {
      id: string;
      username: string;
      firstName: string;
      lastName: string;
      specialty?: string;
      profileImage?: string;
      isVerifiedPhysician?: boolean;
      isVerifiedFounder?: boolean;
    }
  }>;
  specialty?: string;
  memberCount?: number;
  postCount?: number;
  weeklyVisitors?: number;
  weeklyContributions?: number;
  createdAt?: string;
  updatedAt?: string;
  isPrivate?: boolean;
}

export interface PublicUserProfile {
  user: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    specialty?: string;
    subSpecialty?: string;
    institution?: string;
    bio?: string;
    profileImage?: string;
    location?: string;
    website?: string;
    yearsExperience?: number;
    isVerifiedPhysician?: boolean;
    isVerifiedFounder?: boolean;
    createdAt: string;
  };
  stats: {
    postsCount: number;
    commentsCount: number;
    postKarma: number;
    commentKarma: number;
    awardKarma: number;
    totalKarma: number;
    level: number;
    maxLevel: number;
  };
}

export interface User {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  isAdmin?: boolean;
  specialty?: string;
  subSpecialty?: string;
  medicalLicense?: string;
  institution?: string;
  yearsExperience?: number;
  bio?: string;
  profileImage?: string;
  location?: string;
  website?: string;
  isEmailVerified: boolean;
  emailDigestEnabled?: boolean;
  isVerifiedPhysician?: boolean;
  isVerifiedFounder?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface ProfileListPagination {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

export interface UserProfile {
  user: User;
  stats: {
    karma: number;
    postKarma: number;
    commentKarma: number;
    awardKarma: number;
    totalKarma: number;
    level?: number;
    maxLevel?: number;
    pointsToNextLevel?: number;
    nextLevelAtPoints?: number | null;
    levelProgress?: number;
    postsCount: number;
    commentsCount: number;
    communitiesCount: number;
  };
  posts: Post[];
  comments?: Comment[];
  communities: Community[];
  postsPagination?: ProfileListPagination;
  commentsPagination?: ProfileListPagination;
}

export interface Vote {
  id: string;
  userId: string;
  postId?: string;
  commentId?: string;
  value: 1 | -1; // 1 for upvote, -1 for downvote
  type?: 'upvote' | 'downvote';
  createdAt: string;
}

export interface Attachment {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  postId: string;
  createdAt: string;
  // Cloudinary fields
  cloudinaryPublicId?: string;
  cloudinaryUrl?: string;
  optimizedUrl?: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface MedicalTool {
  id: string;
  name: string;
  manufacturer: string;
  category: string;
  description: string;
  specifications: Record<string, any>;
  imageUrl?: string;
  reviews: ToolReview[];
  averageRating: number;
  createdAt: string;
  updatedAt: string;
}

export interface MaudeTrendData {
  series: Array<{ date: string; count: number }>;
  cumulativeSeries?: Array<{ date: string; count: number }>;
  total: number;
  startDate: string;
  endDate: string;
  search: string;
  label: string;
  specialty?: string;
  source: 'openfda';
  lastUpdated: string | null;
  disclaimer: string;
  topDevices: MaudeTopDevice[];
  selectedBrand?: string | null;
  grain?: 'day' | 'month';
  brandSeries?: MaudeBrandSeries[];
  trendingBrands?: MaudeTrendingBrand[];
  hasApiKey?: boolean;
  fetchedAt?: string;
  trend: {
    recentAvg: number;
    priorAvg: number;
    changePct: number | null;
    direction: 'up' | 'down' | 'flat' | 'insufficient';
    windowLabel?: string;
  };
}

export interface MaudeBrandSearchHit {
  name: string;
  shortLabel: string;
  company?: string | null;
  count: number;
  icon: MaudeDeviceIcon;
  match: 'concept' | 'exact' | 'prefix' | 'contains';
  conceptLabel?: string;
}

export interface MaudeBrandSeries {
  name: string;
  shortLabel: string;
  company?: string | null;
  count: number;
  icon: MaudeDeviceIcon;
  series: Array<{ date: string; count: number }>;
  cumulativeSeries: Array<{ date: string; count: number }>;
}

export interface ImplantDirectoryItem {
  id: string;
  slug: string;
  brandName: string;
  systemName?: string | null;
  company?: string | null;
  specialty: string;
  anatomy?: string | null;
  deviceClass: string;
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  status?: string;
  maudeBrandKey?: string | null;
  /** Direct surgical technique / instructional sheet URL (prefer PDF) */
  techniqueGuideUrl?: string | null;
  techniqueGuideTitle?: string | null;
  aiRating?: number | null;
  aiSummary?: string | null;
  aiRatedAt?: string | null;
  memberRatingAvg?: number | null;
  reviewCount: number;
  commentCount?: number;
  catalogScore?: number | null;
  communityScore?: number | null;
  ratingSampleN?: number | null;
  ratingVersion?: string | null;
  utilityScore?: number | null;
  maudeScore?: number | null;
  maudeHazard?: number | null;
  maudeSignal?: string | null;
  scoreBreakdown?: {
    version?: string;
    finalScore?: number;
    utilityScore?: number;
    catalogScore?: number;
    communityScore?: number | null;
    maudeScore?: number | null;
    maudeHazard?: number | null;
    maudeSignal?: string;
    summary?: string;
    facets?: Array<{
      id: string;
      label: string;
      score: number | null;
      status?: string;
      detail: string;
    }>;
    maude?: { safety?: import('../lib/implantSafety').SafetySignalPayload | null } | null;
  } | null;
  imageCount?: number;
  xrayCount?: number;
  galleryExtraCount?: number;
  productImage?: { url: string; alt?: string | null; kind?: string } | null;
  markdownPath?: string;
}

export interface ImplantReview {
  id: string;
  rating: number;
  title?: string | null;
  body: string;
  createdAt: string;
  author: { username: string; firstName: string; lastName: string };
}

export interface ImplantComment {
  id: string;
  body: string;
  parentId: string | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    specialty: string | null;
  };
  voteScore: number;
  upvotes: number;
  downvotes: number;
  userVote: 'upvote' | 'downvote' | null;
  replies?: ImplantComment[];
}

export interface ImplantDetail extends ImplantDirectoryItem {
  longDescription?: string | null;
  /** FDA 510(k) K-number, PMA P-number or De Novo DEN-number (openFDA-verified only). */
  fdaNumber?: string | null;
  /** ISO date (FDA decision date). */
  fdaDecisionDate?: string | null;
  fdaApplicant?: string | null;
  fdaMaterials?: string | null;
  /** accessdata.fda.gov record URL. */
  fdaSourceUrl?: string | null;
  /** Every verified FDA record (one or more), each with its own source link. */
  fdaRecords?: import('../lib/implantFda').FdaRecord[];
  indications?: string | null;
  contraindications?: string | null;
  aliases: string[];
  images: Array<{
    kind: string;
    url: string;
    alt?: string | null;
    attribution?: string | null;
    licenseNote?: string | null;
  }>;
  comments?: ImplantComment[];
  commentsLocked?: boolean;
  canComment?: boolean;
  related?: ImplantDirectoryItem[];
  reviews: ImplantReview[] | null;
  /** Legacy: discussion uses comments */
  reviewsLocked: boolean;
  canWriteReview?: boolean;
  canonicalPath?: string;
}

export interface ImplantListResponse {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  count: number;
  specialty?: string;
  inferredSpecialty?: string | null;
  verifiedCount?: number;
  implants: ImplantDirectoryItem[];
}

export interface MaudeTrendingBrand {
  name: string;
  shortLabel: string;
  company?: string | null;
  count: number;
  icon: MaudeDeviceIcon;
  recentTotal: number;
  priorTotal: number;
  changePct: number;
  direction: 'up' | 'down' | 'flat';
  windowLabel: string;
  isNew: boolean;
  /** Higher = hotter rising; list + graph share this order. */
  risingScore?: number;
}

export type MaudeDeviceIcon =
  | 'knee'
  | 'hip'
  | 'shoulder'
  | 'spine'
  | 'screw'
  | 'plate'
  | 'rod'
  | 'anchor'
  | 'graft'
  | 'instrument'
  | 'generic';

export interface MaudeTopDevice {
  name: string;
  count: number;
  icon: MaudeDeviceIcon;
  shortLabel: string;
  company?: string | null;
  kind?: 'brand';
}

export interface MaudeCountTerm {
  term: string;
  count: number;
}

export interface MaudeBrandSynopsis {
  brand: string;
  shortLabel?: string;
  company?: string | null;
  displayTitle?: string;
  label: string;
  specialty: string;
  startDate: string;
  endDate: string;
  totalReports: number;
  summary: string;
  eventTypes: MaudeCountTerm[];
  deviceProblems: MaudeCountTerm[];
  patientProblems: MaudeCountTerm[];
  samples: Array<{
    date: string;
    eventType: string;
    problems: string[];
    excerpt: string;
    reportNumber: string | null;
  }>;
  disclaimer: string;
}

export interface ToolReview {
  id: string;
  toolId: string;
  userId: string;
  rating: number;
  review: string;
  pros: string[];
  cons: string[];
  createdAt: string;
  updatedAt: string;
  user: User;
}

export interface CommunityTag {
  id: string;
  communityId: string;
  name: string;
  color?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  actorId: string | null;
  postId: string | null;
  commentId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsPage {
  items: AppNotification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function normalizePostAttachments<T extends { attachments?: unknown }>(post: T): T & { attachments: Attachment[] } {
  const a = post.attachments;
  const raw = Array.isArray(a) ? a : [];
  const attachments: Attachment[] = raw.map((item) => {
    const x = item as Record<string, unknown> & Partial<Attachment>;
    const path = typeof x.path === 'string' ? x.path : '';
    const cloud =
      typeof x.cloudinaryUrl === 'string'
        ? x.cloudinaryUrl
        : typeof (x as { cloudinary_url?: string }).cloudinary_url === 'string'
          ? (x as { cloudinary_url: string }).cloudinary_url
          : '';
    const mime =
      typeof x.mimeType === 'string' && x.mimeType.trim()
        ? x.mimeType.trim()
        : typeof x.mimetype === 'string' && x.mimetype.trim()
          ? x.mimetype.trim()
          : 'application/octet-stream';
    const merged: Attachment = {
      ...(x as Attachment),
      mimeType: mime,
      path: path || cloud || (typeof x.filename === 'string' ? x.filename : ''),
      cloudinaryUrl: cloud || path || x.cloudinaryUrl,
    };
    return merged;
  });
  return {
    ...post,
    attachments,
  };
}

class ApiService {
  // Posts
  async getPosts(params: {
    page?: number;
    limit?: number;
    sort?: string;
    community?: string;
    q?: string;
    tag?: string;
    /** Match topic tags whose name or description contains this string (all communities unless `community` is set). */
    tagMatch?: string;
    /** Match topic tags whose name equals this string (case-insensitive; all communities unless `community` is set). */
    tagName?: string;
  } = {}): Promise<{ posts: Post[]; pagination: { page: number; pages: number } }> {
    try {
      const search = new URLSearchParams();
      if (params.page) search.set('page', String(params.page));
      if (params.limit) search.set('limit', String(params.limit));
      if (params.sort) search.set('sort', params.sort);
      if (params.community) search.set('community', params.community);
      if (params.q?.trim()) search.set('q', params.q.trim());
      if (params.tag?.trim()) search.set('tag', params.tag.trim());
      if (params.tagMatch?.trim()) search.set('tagMatch', params.tagMatch.trim());
      if (params.tagName?.trim()) search.set('tagName', params.tagName.trim());
      const response = await api.get(`/posts?${search.toString()}`);
      const payload = response.data?.data;
      if (!payload || !Array.isArray(payload.posts)) {
        throw new Error('Invalid posts response from server');
      }
      return {
        ...payload,
        posts: payload.posts.map((p: Post) => normalizePostAttachments(p)),
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch posts'));
    }
  }

  async getFeed(params: { page?: number; limit?: number; sort?: string } = {}): Promise<{ posts: Post[]; pagination: { page: number; pages: number } }> {
    try {
      const search = new URLSearchParams();
      if (params.page) search.set('page', String(params.page));
      if (params.limit) search.set('limit', String(params.limit));
      if (params.sort) search.set('sort', params.sort);
      const response = await api.get(`/posts/feed?${search.toString()}`);
      const payload = response.data?.data;
      if (!payload || !Array.isArray(payload.posts)) {
        throw new Error('Invalid feed response from server');
      }
      return {
        ...payload,
        posts: payload.posts.map((p: Post) => normalizePostAttachments(p)),
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch feed'));
    }
  }

  async getPost(id: string): Promise<Post> {
    try {
      const response = await api.get(`/posts/${id}`);
      return normalizePostAttachments(response.data.data as Post);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch post');
    }
  }

  async createPost(postData: {
    title: string;
    content?: string;
    communityId: string;
    postType: 'discussion' | 'case_study' | 'tool_review' | 'question' | 'link' | 'poll';
    linkUrl?: string;
    pollOptions?: string[];
    pollEndsAt?: string;
    patientAge?: number;
    procedureType?: string;
    attachments?: Array<{
      url: string;
      filename: string;
      originalName: string;
      mimetype: string;
      size: number;
      cloudinaryPublicId?: string;
      optimizedUrl?: string;
      thumbnailUrl?: string;
      width?: number;
      height?: number;
      duration?: number;
    }>;
    tagIds?: string[];
  }): Promise<Post> {
    try {
      // Map postType to type for backend compatibility
      const { postType, tagIds, ...rest } = postData;
      const backendData = {
        ...rest,
        content: rest.content ?? '',
        type: postType,
        ...(tagIds && tagIds.length > 0 && { tagIds }),
      };
      
      const response = await api.post('/posts', backendData);
      const raw = response.data;
      const post = raw?.data ?? raw;
      if (!post || typeof post !== 'object' || !('id' in post)) {
        throw new Error('Invalid create-post response from server');
      }
      return normalizePostAttachments(post as Post);
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to create post'));
    }
  }

  async updatePost(
    id: string,
    postData: { title?: string; content?: string; tagIds?: string[] }
  ): Promise<Post> {
    try {
      const response = await api.put(`/posts/${id}`, postData);
      const raw = response.data;
      const post = raw?.data ?? raw;
      if (!post || typeof post !== 'object' || !('id' in post)) {
        throw new Error('Invalid update-post response from server');
      }
      return normalizePostAttachments(post as Post);
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to update post'));
    }
  }

  async deletePost(id: string): Promise<void> {
    try {
      await api.delete(`/posts/${id}`);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to delete post');
    }
  }

  // Comments
  async getComments(postId: string): Promise<Comment[]> {
    try {
      const response = await api.get(`/comments/post/${postId}`);
      // Backend returns { success: true, data: { comments: [...], pagination: {...} } }
      if (response.data.data?.comments) {
        return response.data.data.comments;
      }
      // Fallback for different response structures
      if (Array.isArray(response.data.data)) {
        return response.data.data;
      }
      if (Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error: any) {
      console.error('Error fetching comments:', error);
      throw new Error(error.response?.data?.message || 'Failed to fetch comments');
    }
  }

  async createComment(postId: string, content: string, parentId?: string): Promise<Comment> {
    try {
      const payload: any = {
        postId: String(postId),
        content: String(content).trim(),
      };
      
      if (parentId) {
        payload.parentId = String(parentId);
      }
      
      console.log('🌐 API: Creating comment', { payload, url: '/comments' });
      const response = await api.post('/comments', payload);
      console.log('🌐 API: Comment created response', { status: response.status, data: response.data });
      
      // Handle different response structures
      if (response.data?.data) {
        return response.data.data;
      }
      if (response.data?.success && response.data?.data) {
        return response.data.data;
      }
      return response.data;
    } catch (error: any) {
      const errorMessage = error.response?.data?.message 
        || error.response?.data?.error 
        || error.message 
        || 'Failed to create comment';
      
      throw new Error(errorMessage);
    }
  }

  async updateComment(id: string, content: string): Promise<Comment> {
    try {
      const response = await api.put(`/comments/${id}`, { content });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to update comment');
    }
  }

  async deleteComment(id: string): Promise<void> {
    try {
      await api.delete(`/comments/${id}`);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to delete comment');
    }
  }

  // Voting
  async votePost(postId: string, value: 1 | -1): Promise<Vote> {
    try {
      const type = value === 1 ? 'upvote' : 'downvote';
      const response = await api.post(`/posts/${postId}/vote`, { type });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to vote on post');
    }
  }

  async votePoll(
    postId: string,
    optionIndex: number
  ): Promise<{ pollVoteCounts: number[]; userPollVoteIndex: number | null; pollClosed: boolean }> {
    try {
      const response = await api.post(`/posts/${postId}/poll-vote`, { optionIndex });
      const data = response.data?.data;
      if (!data || !Array.isArray(data.pollVoteCounts)) {
        throw new Error('Invalid poll vote response from server');
      }
      return {
        pollVoteCounts: data.pollVoteCounts,
        userPollVoteIndex:
          data.userPollVoteIndex === null || data.userPollVoteIndex === undefined
            ? null
            : Number(data.userPollVoteIndex),
        pollClosed: Boolean(data.pollClosed),
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to submit vote'));
    }
  }

  async voteComment(commentId: string, value: 1 | -1): Promise<Vote> {
    try {
      const type = value === 1 ? 'upvote' : 'downvote';
      const response = await api.post(`/comments/${commentId}/vote`, { type });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to vote on comment');
    }
  }

  // Communities
  async getCommunities(): Promise<Community[]> {
    try {
      const response = await api.get('/communities');
      return response.data.data || response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch communities');
    }
  }

  async createCommunity(body: {
    name: string;
    description: string;
    rules?: string;
    slug?: string;
  }): Promise<{
    id: string;
    name: string;
    slug: string;
    description: string;
    rules: string | null;
    ownerId: string;
    memberCount: number;
    postCount: number;
    createdAt: string;
    updatedAt: string;
  }> {
    try {
      const response = await api.post('/communities', body);
      return response.data.data;
    } catch (error: any) {
      const msg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        (Array.isArray(error.response?.data?.errors) &&
          error.response.data.errors.map((e: { msg?: string }) => e.msg).filter(Boolean).join(', ')) ||
        'Failed to create community';
      throw new Error(msg);
    }
  }

  async getCommunity(id: string): Promise<Community> {
    try {
      const response = await api.get(`/communities/${id}`);
      return response.data.data || response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch community');
    }
  }

  async updateCommunity(id: string, data: { profileImage?: string; bannerImage?: string; description?: string }): Promise<Community> {
    try {
      const response = await api.put(`/communities/${id}`, data);
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to update community');
    }
  }

  async uploadCommunityProfileImage(file: File): Promise<{ imageUrl: string; optimizedUrl?: string; cloudinaryUrl?: string }> {
    try {
      const formData = new FormData();
      formData.append('image', file);
      
      const response = await api.post('/upload/community-image-cloudinary', formData, multipartFormDataConfig);
      const item = response.data.data;
      // Use optimized Cloudinary URL for better performance
      const imageUrl = item.optimizedUrl || item.cloudinaryUrl || item.imageUrl || item.secure_url;
      return {
        imageUrl,
        optimizedUrl: item.optimizedUrl,
        cloudinaryUrl: item.cloudinaryUrl
      };
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to upload community image');
    }
  }

  async uploadCommunityBanner(file: File): Promise<{ imageUrl: string; optimizedUrl?: string; cloudinaryUrl?: string }> {
    try {
      const formData = new FormData();
      formData.append('banner', file);
      
      const response = await api.post('/upload/community-banner-cloudinary', formData, multipartFormDataConfig);
      const item = response.data.data;
      // Use optimized Cloudinary URL for better performance
      const imageUrl = item.optimizedUrl || item.cloudinaryUrl || item.imageUrl || item.secure_url;
      return {
        imageUrl,
        optimizedUrl: item.optimizedUrl,
        cloudinaryUrl: item.cloudinaryUrl
      };
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to upload banner');
    }
  }

  // Tags
  async getCommunityTags(communityId: string): Promise<CommunityTag[]> {
    try {
      const response = await api.get(`/communities/${communityId}/tags`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch community tags');
    }
  }

  async createCommunityTag(communityId: string, tagData: { name: string; color?: string; description?: string }): Promise<CommunityTag> {
    try {
      const response = await api.post(`/communities/${communityId}/tags`, tagData);
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string; errors?: Array<{ msg?: string }> } } };
      const d = err.response?.data;
      const fromArr = Array.isArray(d?.errors) ? d!.errors!.map((e) => e.msg).filter(Boolean).join(', ') : '';
      throw new Error(fromArr || d?.message || apiErrorMessage(error, 'Failed to create tag'));
    }
  }

  async updateCommunityTag(communityId: string, tagId: string, tagData: { name?: string; color?: string; description?: string }): Promise<CommunityTag> {
    try {
      const response = await api.put(`/communities/${communityId}/tags/${tagId}`, tagData);
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string; errors?: Array<{ msg?: string }> } } };
      const d = err.response?.data;
      const fromArr = Array.isArray(d?.errors) ? d!.errors!.map((e) => e.msg).filter(Boolean).join(', ') : '';
      throw new Error(fromArr || d?.message || apiErrorMessage(error, 'Failed to update tag'));
    }
  }

  async deleteCommunityTag(communityId: string, tagId: string): Promise<void> {
    try {
      await api.delete(`/communities/${communityId}/tags/${tagId}`);
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to delete tag');
    }
  }

  async uploadPostImages(files: File[]): Promise<
    Array<{
      path: string;
      filename: string;
      originalName: string;
      size: number;
      mimetype: string;
      cloudinaryUrl?: string;
      cloudinaryPublicId?: string;
      optimizedUrl?: string;
      thumbnailUrl?: string;
      width?: number;
      height?: number;
    }>
  > {
    try {
      const formData = new FormData();
      files.forEach(file => formData.append('images', file));
      
      const response = await api.post('/upload/post-images-cloudinary', formData, multipartFormDataConfig);
      return response.data.data.map((item: any) => ({
        path: item.url || item.cloudinaryUrl || item.path,
        filename: item.filename,
        originalName: item.originalName,
        size: item.size,
        mimetype: item.mimetype,
        cloudinaryUrl: item.url || item.cloudinaryUrl,
        cloudinaryPublicId: item.cloudinaryPublicId,
        optimizedUrl: item.optimizedUrl,
        thumbnailUrl: item.thumbnailUrl,
        width: item.width,
        height: item.height,
      }));
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to upload images'));
    }
  }

  async uploadPostVideos(files: File[]): Promise<
    Array<{
      path: string;
      filename: string;
      originalName: string;
      size: number;
      mimetype: string;
      cloudinaryUrl?: string;
      cloudinaryPublicId?: string;
      optimizedUrl?: string;
      thumbnailUrl?: string;
      duration?: number;
      width?: number;
      height?: number;
    }>
  > {
    try {
      const formData = new FormData();
      files.forEach(file => formData.append('videos', file));
      
      const response = await api.post('/upload/post-videos-cloudinary', formData, multipartFormDataConfig);
      return response.data.data.map((item: any) => ({
        path: item.url || item.cloudinaryUrl || item.path,
        filename: item.filename,
        originalName: item.originalName,
        size: item.size,
        mimetype: item.mimetype,
        cloudinaryUrl: item.url || item.cloudinaryUrl,
        cloudinaryPublicId: item.cloudinaryPublicId,
        optimizedUrl: item.optimizedUrl,
        thumbnailUrl: item.thumbnailUrl,
        duration: item.duration,
        width: item.width,
        height: item.height,
      }));
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to upload videos'));
    }
  }

  /** Public readiness for post media (no secrets). */
  async getUploadStatus(): Promise<{
    cloudinaryConfigured: boolean;
    mediaConfigured?: boolean;
    r2Configured?: boolean;
    cloudflareConfigured?: boolean;
    activeProvider?: 'r2' | 'cloudflare' | 'cloudinary' | null;
    limits: { imageMb: number; videoMb: number };
  }> {
    const response = await api.get('/upload/status');
    const data = response.data?.data;
    if (!data || typeof data.cloudinaryConfigured !== 'boolean') {
      throw new Error('Invalid upload status response');
    }
    return data;
  }

  async uploadAvatar(file: File): Promise<{ path: string; filename: string; originalName: string; size: number; mimetype: string; width: number; height: number }> {
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const response = await api.post('/upload/avatar-cloudinary', formData, multipartFormDataConfig);
      const item = response.data.data;
      // Use optimized Cloudinary URL for better performance (256x256 optimized for avatars)
      // Fallback to regular Cloudinary URL if optimized not available
      // Prefer stable secure URL for DB storage; transformation URLs can break some clients
      const cloudinaryUrl =
        item.cloudinaryUrl || item.url || item.secure_url || item.optimizedUrl || item.path;
      if (!cloudinaryUrl || typeof cloudinaryUrl !== 'string' || !/^https?:\/\//i.test(cloudinaryUrl)) {
        throw new Error('Upload succeeded but no image URL was returned. Is Cloudinary configured on the server?');
      }
      return {
        path: cloudinaryUrl,
        filename: item.filename,
        originalName: item.originalName,
        size: item.size,
        mimetype: item.mimetype,
        width: item.width,
        height: item.height
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to upload avatar'));
    }
  }

  // User Profile
  async getUserProfile(params?: {
    postsPage?: number;
    postsLimit?: number;
    commentsPage?: number;
    commentsLimit?: number;
    omitComments?: boolean;
  }): Promise<UserProfile> {
    try {
      const search = new URLSearchParams();
      if (params?.postsPage != null) search.set('postsPage', String(params.postsPage));
      if (params?.postsLimit != null) search.set('postsLimit', String(params.postsLimit));
      if (params?.commentsPage != null) search.set('commentsPage', String(params.commentsPage));
      if (params?.commentsLimit != null) search.set('commentsLimit', String(params.commentsLimit));
      if (params?.omitComments) search.set('omitComments', 'true');
      const q = search.toString();
      const response = await api.get(q ? `/auth/profile?${q}` : '/auth/profile');
      const payload = response.data;
      let data = payload?.data;
      if (!data?.user && payload?.user) {
        data = payload as UserProfile;
      }
      if (!data?.user) {
        throw new Error('Invalid profile response from server');
      }
      return data as UserProfile;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch user profile'));
    }
  }

  async getPublicUserProfile(username: string): Promise<PublicUserProfile> {
    try {
      const response = await api.get(`/users/${encodeURIComponent(username)}`);
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch user profile'));
    }
  }

  async getPublicUserPosts(
    username: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<{ posts: Post[]; pagination: { page: number; pages: number; total: number } }> {
    try {
      const search = new URLSearchParams();
      if (params.page) search.set('page', String(params.page));
      if (params.limit) search.set('limit', String(params.limit));
      const qs = search.toString();
      const response = await api.get(
        `/users/${encodeURIComponent(username)}/posts${qs ? `?${qs}` : ''}`
      );
      const payload = response.data?.data;
      return {
        ...payload,
        posts: (payload.posts || []).map((p: Post) => normalizePostAttachments(p)),
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch user posts'));
    }
  }

  async getPublicUserComments(
    username: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<{ comments: Comment[]; pagination: { page: number; pages: number; total: number } }> {
    try {
      const search = new URLSearchParams();
      if (params.page) search.set('page', String(params.page));
      if (params.limit) search.set('limit', String(params.limit));
      const qs = search.toString();
      const response = await api.get(
        `/users/${encodeURIComponent(username)}/comments${qs ? `?${qs}` : ''}`
      );
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch user comments'));
    }
  }

  async getUserCommunities(): Promise<Community[]> {
    try {
      const response = await api.get('/auth/communities');
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch user communities');
    }
  }

  async followCommunity(communityId: string): Promise<{ following: boolean; message: string }> {
    try {
      const response = await api.post(`/auth/communities/${communityId}/follow`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to follow/unfollow community');
    }
  }

  // Medical Tools
  async getMedicalTools(page = 1, limit = 20, search?: string): Promise<{ tools: MedicalTool[]; total: number }> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });
      
      if (search) {
        params.append('search', search);
      }
      
      const response = await api.get(`/tools?${params}`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch medical tools');
    }
  }

  async getMedicalTool(id: string): Promise<MedicalTool> {
    try {
      const response = await api.get(`/tools/${id}`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch medical tool');
    }
  }

  async searchMaudeBrands(params: {
    q: string;
    specialty?: string;
    limit?: number;
  }): Promise<MaudeBrandSearchHit[]> {
    try {
      const search = new URLSearchParams();
      search.set('q', params.q);
      if (params.specialty) search.set('specialty', params.specialty);
      if (params.limit != null) search.set('limit', String(params.limit));
      const response = await api.get(`/maude/search?${search.toString()}`);
      const raw = response.data;
      const data = raw?.data ?? raw;
      const results = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
      return results as MaudeBrandSearchHit[];
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to search MAUDE brands'));
    }
  }

  async requestMaudeBrand(params: {
    brand: string;
    company?: string;
    specialty?: string;
    note?: string;
    contactEmail?: string;
  }): Promise<{ id: string; duplicate: boolean; message: string }> {
    try {
      const response = await api.post('/maude/brand-request', {
        brand: params.brand,
        company: params.company || undefined,
        specialty: params.specialty || undefined,
        note: params.note || undefined,
        contactEmail: params.contactEmail || undefined,
      });
      const raw = response.data;
      const data = raw?.data ?? raw;
      return {
        id: String(data?.id || ''),
        duplicate: Boolean(data?.duplicate),
        message: String(data?.message || 'Request received'),
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to submit brand request'));
    }
  }

  async getMaudeBrandSynopsis(params: {
    brand: string;
    specialty?: string;
    days?: number;
  }): Promise<MaudeBrandSynopsis> {
    try {
      const search = new URLSearchParams();
      search.set('brand', params.brand);
      if (params.specialty) search.set('specialty', params.specialty);
      if (params.days != null) search.set('days', String(params.days));
      const response = await api.get(`/maude/synopsis?${search.toString()}`);
      const raw = response.data;
      const data = raw?.data ?? raw;
      if (!data?.summary || typeof data.brand !== 'string') {
        throw new Error('Invalid MAUDE synopsis response');
      }
      return data as MaudeBrandSynopsis;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch MAUDE brand synopsis'));
    }
  }

  async getMaudeTrends(params: {
    days?: number;
    specialty?: string;
    preset?: string;
    brand?: string;
    productCode?: string;
    deviceName?: string;
    q?: string;
  } = {}): Promise<MaudeTrendData> {
    try {
      const search = new URLSearchParams();
      if (params.days != null) search.set('days', String(params.days));
      if (params.specialty) search.set('specialty', params.specialty);
      if (params.preset) search.set('preset', params.preset);
      if (params.brand) search.set('brand', params.brand);
      if (params.productCode) search.set('productCode', params.productCode);
      if (params.deviceName) search.set('deviceName', params.deviceName);
      if (params.q) search.set('q', params.q);
      const qs = search.toString();
      const response = await api.get(`/maude/trends${qs ? `?${qs}` : ''}`);
      const raw = response.data;
      const data = raw?.data ?? raw;
      if (!data?.series || !Array.isArray(data.series)) {
        throw new Error('Invalid MAUDE trends response');
      }
      if (!Array.isArray(data.topDevices)) {
        data.topDevices = [];
      }
      return data as MaudeTrendData;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to fetch MAUDE trends'));
    }
  }

  async getImplants(params: {
    q?: string;
    specialty?: string;
    deviceClass?: string;
    verified?: boolean;
    sort?: 'ai' | 'name' | 'reviews';
    page?: number;
    pageSize?: number;
    limit?: number;
  } = {}): Promise<ImplantListResponse> {
    try {
      const search = new URLSearchParams();
      if (params.q) search.set('q', params.q);
      if (params.specialty) search.set('specialty', params.specialty);
      if (params.deviceClass) search.set('deviceClass', params.deviceClass);
      if (params.verified) search.set('verified', '1');
      if (params.sort && params.sort !== 'ai') search.set('sort', params.sort);
      if (params.page) search.set('page', String(params.page));
      if (params.pageSize) search.set('pageSize', String(params.pageSize));
      else if (params.limit) search.set('pageSize', String(params.limit));
      const qs = search.toString();
      const response = await api.get(`/implants${qs ? `?${qs}` : ''}`);
      const data = response.data.data;
      return {
        total: data.total ?? data.count ?? 0,
        page: data.page ?? 1,
        pageSize: data.pageSize ?? data.implants?.length ?? 0,
        totalPages: data.totalPages ?? 1,
        count: data.count ?? data.implants?.length ?? 0,
        specialty: data.specialty,
        inferredSpecialty: data.inferredSpecialty ?? null,
        verifiedCount: typeof data.verifiedCount === 'number' ? data.verifiedCount : 0,
        implants: data.implants || [],
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to load implant directory'));
    }
  }

  async getImplant(slug: string): Promise<ImplantDetail> {
    try {
      const response = await api.get(`/implants/${encodeURIComponent(slug)}`);
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to load implant'));
    }
  }

  /** Admin-only draft queue (ingest staging). */
  async getImplantDrafts(params: { page?: number; pageSize?: number } = {}): Promise<ImplantListResponse> {
    try {
      const search = new URLSearchParams();
      if (params.page) search.set('page', String(params.page));
      if (params.pageSize) search.set('pageSize', String(params.pageSize));
      const qs = search.toString();
      const response = await api.get(`/implants/admin/drafts${qs ? `?${qs}` : ''}`);
      const data = response.data.data;
      return {
        total: data.total ?? 0,
        page: data.page ?? 1,
        pageSize: data.pageSize ?? 24,
        totalPages: data.totalPages ?? 1,
        count: data.implants?.length ?? 0,
        implants: data.implants || [],
      };
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to load implant drafts'));
    }
  }

  async upsertImplantReview(
    slug: string,
    payload: { rating: number; title?: string; body: string }
  ): Promise<ImplantReview> {
    try {
      const response = await api.post(`/implants/${encodeURIComponent(slug)}/reviews`, payload);
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to save review'));
    }
  }

  async createImplantComment(
    slug: string,
    payload: { body: string; parentId?: string }
  ): Promise<ImplantComment> {
    try {
      const response = await api.post(`/implants/${encodeURIComponent(slug)}/comments`, payload);
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to post comment'));
    }
  }

  async voteImplantComment(
    slug: string,
    commentId: string,
    type: 'upvote' | 'downvote'
  ): Promise<{
    commentId: string;
    voteScore: number;
    upvotes: number;
    downvotes: number;
    userVote: 'upvote' | 'downvote' | null;
  }> {
    try {
      const response = await api.post(
        `/implants/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}/vote`,
        { type }
      );
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to vote on comment'));
    }
  }

  async deleteImplantComment(slug: string, commentId: string): Promise<void> {
    try {
      await api.delete(
        `/implants/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}`
      );
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to delete comment'));
    }
  }

  async updateImplantAdmin(
    slug: string,
    payload: Partial<{
      brandName: string;
      systemName: string | null;
      company: string | null;
      specialty: string;
      anatomy: string | null;
      deviceClass: string;
      description: string | null;
      longDescription: string | null;
      indications: string | null;
      contraindications: string | null;
      seoTitle: string | null;
      seoDescription: string | null;
      maudeBrandKey: string | null;
      techniqueGuideUrl: string | null;
      techniqueGuideTitle: string | null;
      aiRating: number | null;
      aiSummary: string | null;
      status: string;
      aliases: string[];
    }>
  ): Promise<{ slug: string; status: string }> {
    try {
      const response = await api.patch(`/implants/${encodeURIComponent(slug)}`, payload);
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to update implant'));
    }
  }

  // File Upload
  async uploadFile(file: File, postId?: string): Promise<Attachment> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      if (postId) {
        formData.append('postId', postId);
      }
      
      const response = await api.post('/upload', formData, multipartFormDataConfig);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to upload file');
    }
  }

  // Moderation
  async getModerationQueue(type: 'post' | 'comment' = 'post', page = 1, limit = 20): Promise<any> {
    try {
      const response = await api.get(`/moderation/queue?type=${type}&page=${page}&limit=${limit}`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch moderation queue');
    }
  }

  async getModerationUsers(
    page = 1,
    limit = 20,
    search?: string,
    physicianVerificationPending?: boolean
  ): Promise<any> {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });
      if (search) params.append('search', search);
      if (physicianVerificationPending) params.append('physicianVerificationPending', 'true');
      
      const response = await api.get(`/moderation/users?${params}`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch users');
    }
  }

  async banUser(userId: string, banned: boolean, reason?: string): Promise<void> {
    try {
      await api.post(`/moderation/users/${userId}/ban`, { banned, reason });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to ban/unban user');
    }
  }

  async promoteUser(userId: string, isAdmin: boolean): Promise<void> {
    try {
      await api.post(`/moderation/users/${userId}/promote`, { isAdmin });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to promote/demote user');
    }
  }

  async addCommunityModerator(communityId: string, userId: string): Promise<void> {
    try {
      await api.post(`/moderation/communities/${communityId}/moderators`, {
        userId,
        action: 'add',
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to add moderator');
    }
  }

  async removeCommunityModerator(communityId: string, userId: string): Promise<void> {
    try {
      await api.post(`/moderation/communities/${communityId}/moderators`, {
        userId,
        action: 'remove',
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to remove moderator');
    }
  }

  async getModerationPermissions(): Promise<any> {
    try {
      const response = await api.get('/moderation/permissions');
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch moderation permissions');
    }
  }

  async recordPageView(path: string, referrer?: string): Promise<void> {
    await api.post(
      '/analytics/pageview',
      { path, referrer: referrer || null },
      { timeout: 4000 }
    );
  }

  async getPublicStats(): Promise<PublicSiteStats> {
    try {
      const response = await api.get('/analytics/stats');
      // Canonical payload is { success, data }. Also accept a legacy flat body.
      return (response.data?.data || response.data) as PublicSiteStats;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch site stats');
    }
  }

  async getAdminStats(): Promise<{
    totalUsers: number;
    totalPosts: number;
    totalComments: number;
    totalCommunities: number;
    postsThisWeek: number;
    commentsThisWeek: number;
    newUsersThisWeek: number;
    traffic: {
      pageViewsToday: number;
      pageViewsWeek: number;
      pageViewsMonth: number;
      pageViewsAllTime: number;
      uniqueVisitorsToday: number;
      uniqueVisitorsWeek: number;
      uniqueVisitorsMonth: number;
      uniqueVisitorsAllTime: number;
      startupsPageViewsWeek: number;
      loggedInViewsWeek: number;
      topPagesWeek: Array<{ path: string; views: number }>;
      dailyPageViews: Array<{ date: string; views: number }>;
      peakDay: { date: string; views: number } | null;
      daysOnAir: number;
      avgViewsPerDay: number;
      trackingSince?: string;
      bots: {
        hits: number;
        hitsToday: number;
        hits7d: number;
        aiAgent7d: number;
        aiCrawl7d: number;
        byCategory: Array<{ category: string; views: number }>;
        topFamilies: Array<{ family: string; category: string; views: number }>;
        topPaths: Array<{ path: string; views: number }>;
        aiFamilies7d: Array<{ family: string; category: string; views: number }>;
        recent: Array<{ family: string; category: string; path: string; at: string }>;
        source: string;
      };
    };
    gaMeasurementId: string | null;
  }> {
    try {
      const response = await api.get('/moderation/stats');
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch admin stats');
    }
  }

  async getCommunityModerators(communityId: string): Promise<any> {
    try {
      const response = await api.get(`/moderation/communities/${communityId}/moderators`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to fetch community moderators');
    }
  }

  async searchUsers(query: string, communityId?: string): Promise<any> {
    try {
      const params = new URLSearchParams({ q: query });
      if (communityId) params.append('communityId', communityId);
      const response = await api.get(`/moderation/users/search?${params.toString()}`);
      return response.data.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to search users');
    }
  }

  async lockPost(postId: string, locked: boolean): Promise<void> {
    try {
      await api.post(`/posts/${postId}/lock`, { locked });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to lock/unlock post');
    }
  }

  async pinPost(postId: string, pinned: boolean): Promise<void> {
    try {
      await api.post(`/posts/${postId}/pin`, { pinned });
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Failed to pin/unpin post');
    }
  }

  // Verify/Unverify physician (Admin only)
  async verifyPhysician(userId: string, isVerified: boolean): Promise<User> {
    try {
      const response = await api.put(`/auth/verify/${userId}`, { isVerified });
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to verify physician'));
    }
  }

  async verifyFounder(userId: string, isVerified: boolean): Promise<User> {
    try {
      const response = await api.put(`/auth/verify-founder/${userId}`, { isVerified });
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to verify founder'));
    }
  }

  // Notifications
  async getNotifications(page = 1, limit = 20): Promise<NotificationsPage> {
    try {
      const response = await api.get('/notifications', { params: { page, limit } });
      return response.data.data;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to load notifications'));
    }
  }

  async getUnreadNotificationCount(): Promise<number> {
    try {
      const response = await api.get('/notifications/unread-count');
      return response.data.data?.count ?? 0;
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to load unread count'));
    }
  }

  async markNotificationRead(id: string): Promise<void> {
    try {
      await api.put(`/notifications/${encodeURIComponent(id)}/read`);
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to mark notification read'));
    }
  }

  async markAllNotificationsRead(): Promise<void> {
    try {
      await api.put('/notifications/read-all');
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to mark all read'));
    }
  }

  async deleteNotification(id: string): Promise<void> {
    try {
      await api.delete(`/notifications/${encodeURIComponent(id)}`);
    } catch (error: unknown) {
      throw new Error(apiErrorMessage(error, 'Failed to delete notification'));
    }
  }
}

export type PublicSiteStats = {
  pageViews: number;
  visitors: number;
  viewsToday: number;
  views7d: number;
  views30d: number;
  visitors7d: number;
  visitors30d: number;
  peakDay: number;
  peakDayDate: string | null;
  daysOnAir: number;
  avgViewsPerDay: number;
  countries: number;
  regions: number;
  pathCount: number;
  launchedAt: string;
  series: Array<{ date: string; views: number; visitors: number }>;
  topPaths: Array<{ path: string; views: number }>;
  topCountries: Array<{ c: string; n: number }>;
  live: Array<{ path: string; ago: string; c: string; country?: string }>;
  liveNow: number;
  geo: boolean;
  geoDetail: string;
  updatedAt: string;
  llm?: {
    windows: Record<
      string,
      { label: string; humans: number; byProduct: Array<{ id: string; label: string; n: number }> }
    >;
    series: Array<{ date: string; aiBots: number; humanFromLlm: number; humans: number }>;
    productSeries: Array<Record<string, number | string>>;
    products: Array<{ id: string; label: string }>;
    note: string;
    aiBotsAllTime: number;
    humansFromChatAllTime: number;
  };
  bots?: {
    hits: number;
    hitsAll?: number;
    hitsToday: number;
    hits7d: number;
    aiAgent7d: number;
    aiCrawl7d: number;
    aiAgentAll?: number;
    aiCrawlAll?: number;
    byCategory: Array<{ category: string; views: number }>;
    topFamilies: Array<{ family: string; category: string; views: number }>;
    topPaths: Array<{ path: string; views: number }>;
    aiFamilies7d: Array<{ family: string; category: string; views: number }>;
    recent: Array<{ family: string; category: string; path: string; at: string; ago?: string }>;
    source: string;
  };
};

// Export singleton instance
export const apiService = new ApiService();
export default apiService;
