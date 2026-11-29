import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiService } from '../services/apiService';
import FeedPostCard from '../components/FeedPostCard';
import { useAuth } from '../contexts/AuthContext';
import { CASE_TOPIC_DISPLAY_NAME } from '../lib/topicTags';
import { DocumentMeta } from '../components/DocumentMeta';
import { shareCardProps } from '../lib/ogCards';
import { buildHubCollectionJsonLd } from '../lib/seo';

type SortOption = 'best' | 'hot' | 'newest' | 'top' | 'rising';

const Cases: React.FC = () => {
  const { user } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedCommunity, setSelectedCommunity] = useState<string>('all');

  const { data: communities } = useQuery({
    queryKey: ['communities'],
    queryFn: () => apiService.getCommunities(),
  });

  const { data: postsData, isLoading: postsLoading } = useQuery({
    queryKey: ['cases-posts', sortBy, selectedCommunity],
    queryFn: () => {
      const params: {
        limit: number;
        sort: SortOption;
        tagName: string;
        community?: string;
      } = {
        limit: 25,
        sort: sortBy,
        tagName: CASE_TOPIC_DISPLAY_NAME,
      };
      if (selectedCommunity !== 'all') {
        params.community = selectedCommunity;
      }
      return apiService.getPosts(params);
    },
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });

  const posts = postsData?.posts || [];

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'best', label: 'Best' },
    { value: 'hot', label: 'Hot' },
    { value: 'newest', label: 'New' },
    { value: 'top', label: 'Top' },
    { value: 'rising', label: 'Rising' },
  ];

  const hubJsonLd = useMemo(
    () =>
      buildHubCollectionJsonLd({
        path: '/cases',
        name: 'Case studies',
        description: `Orthopedic and spine case discussions tagged ${CASE_TOPIC_DISPLAY_NAME} across all communities.`,
      }),
    []
  );

  return (
    <div className="mx-auto min-w-0 max-w-4xl px-3 sm:px-4">
      <DocumentMeta
        title="Cases"
        description={`Case studies and surgical cases tagged ${CASE_TOPIC_DISPLAY_NAME}. Orthopedic and spine discussions on OrthoAndSpineTools.`}
        canonicalPath="/cases"
        jsonLd={hubJsonLd}
        {...shareCardProps('cases')}
      />
      <div className="bg-white border border-gray-200 p-3 sm:p-4 mb-4">
        <div className="flex flex-col gap-3 sm:gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-gray-900">Cases</h1>
            <p className="text-sm text-gray-600 mt-1">
              Posts tagged with the {CASE_TOPIC_DISPLAY_NAME} topic across all communities. Each community includes a
              default {CASE_TOPIC_DISPLAY_NAME} tag when you create a post.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            {user && (
              <Link
                to="/create-post?mode=case"
                className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors touch-manipulation shrink-0"
              >
                Create a case post
              </Link>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-4 sm:flex-1">
              <div className="relative w-full sm:w-auto">
                <select
                  value={selectedCommunity}
                  onChange={(e) => setSelectedCommunity(e.target.value)}
                  className="w-full sm:w-auto appearance-none bg-white border border-gray-300 rounded-md px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">All communities</option>
                  {communities?.map((community) => (
                    <option key={community.id} value={community.id}>
                      {community.name}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              <div className="relative w-full sm:w-auto">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full sm:w-auto appearance-none bg-white border border-gray-300 rounded-md px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2 p-2 sm:p-4">
        {postsLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Loading posts...</span>
          </div>
        ) : posts.length > 0 ? (
          posts.map((post) => <FeedPostCard key={post.id} post={post} />)
        ) : (
          <div className="bg-white border border-gray-200 p-4 sm:p-6 text-center">
            <p className="text-gray-500">No case-tagged posts yet</p>
            <p className="text-sm text-gray-400 mt-2">
              Create a post and select the {CASE_TOPIC_DISPLAY_NAME} topic tag. New communities include it by default;
              older communities may need the tag added in community settings (or a one-time server backfill after
              deploy).
            </p>
            {user && (
              <Link
                to="/create-post?mode=case"
                className="inline-flex mt-4 min-h-[44px] items-center justify-center px-4 rounded-full bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                Create a case post
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Cases;
