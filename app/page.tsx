'use client';

import { useMemo, useState, useEffect } from 'react';
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  Chain,
} from 'viem';
import { foundry } from 'viem/chains';

declare global {
  interface Window {
    ethereum?: any;
  }
}

// Monad Testnet
const monadTestnet: Chain = {
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Monad',
    symbol: 'MON',
  },
  rpcUrls: {
    default: {
      http: ['https://testnet-rcp.monad.xyz'],
    },
  },
  blockExplorers: {
    default: { name: 'Monad Explorer', url: 'https://testnet.monad.xyz' },
  },
};

interface Post {
  id: string;
  content: string;
  author: string;
  timestamp: string;
  hash?: string;
  inappropriateCount: number;
  views: number;
  inappropriateRatio: number;
  shouldHide: boolean;
}

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

const CHAIN_ID = parseInt(process.env.NEXT_PUBLIC_CHAIN_ID || '10143');
const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || 'https://testnet-rpc.monad.xyz';
const IS_MONAD = true; // Chain mode enabled - contract deployed on Monad
const selectedChain = IS_MONAD ? monadTestnet : foundry;
const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as
  | `0x${string}`
  | undefined;

const postRegistryAbi = [
  {
    type: 'function' as const,
    name: 'postCount',
    stateMutability: 'view' as const,
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function' as const,
    name: 'createPost',
    stateMutability: 'nonpayable' as const,
    inputs: [{ name: 'content', type: 'string' }],
    outputs: [{ name: 'postId', type: 'uint256' }],
  },
  {
    type: 'function' as const,
    name: 'viewPost',
    stateMutability: 'nonpayable' as const,
    inputs: [{ name: 'postId', type: 'uint256' }],
    outputs: [
      {
        name: 'post',
        type: 'tuple' as const,
        components: [
          { name: 'content', type: 'string' },
          { name: 'author', type: 'address' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'views', type: 'uint256' },
          { name: 'flags', type: 'uint256' },
        ],
      },
    ],
  },
  {
    type: 'function' as const,
    name: 'flagPost',
    stateMutability: 'nonpayable' as const,
    inputs: [{ name: 'postId', type: 'uint256' }],
    outputs: [{ name: 'flags', type: 'uint256' }],
  },
  {
    type: 'function' as const,
    name: 'getPost',
    stateMutability: 'view' as const,
    inputs: [{ name: 'postId', type: 'uint256' }],
    outputs: [
      {
        name: 'post',
        type: 'tuple' as const,
        components: [
          { name: 'content', type: 'string' },
          { name: 'author', type: 'address' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'views', type: 'uint256' },
          { name: 'flags', type: 'uint256' },
        ],
      },
    ],
  },
] as const;

function Toast({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = {
    success: 'bg-[#5a5a5a]',
    error: 'bg-[#6a6a6a]',
    info: 'bg-[#4a4a4a]',
  }[toast.type];

  return (
    <div className={`${bgColor} text-white px-4 py-3 rounded border border-[#5a5a5a] mb-2`}>
      {toast.message}
    </div>
  );
}

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [revealedPosts, setRevealedPosts] = useState<Set<string>>(new Set());
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [flagThreshold, setFlagThreshold] = useState<number>(50);
  const useChain = true; // Always use blockchain mode
  const [toasts, setToasts] = useState<Toast[]>([]);

  const publicClient = useMemo(
    () =>
      createPublicClient({
        chain: selectedChain,
        transport: http(RPC_URL),
      }),
    []
  );

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString();
    setToasts((prev) => [...prev, { id, message, type }]);
  };

  const getWalletClient = () => {
    if (!window.ethereum) {
      showToast('MetaMask not installed', 'error');
      return null;
    }
    return createWalletClient({
      chain: selectedChain,
      transport: custom(window.ethereum),
    });
  };

  const connectWallet = async () => {
    setLoading(true);
    try {
      const walletClient = getWalletClient();
      if (!walletClient) {
        setLoading(false);
        return;
      }

      // First, try to switch to target network
      try {
        const chainIdHex = `0x${CHAIN_ID.toString(16)}`;
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: chainIdHex }],
        });
      } catch (switchError: any) {
        // Network not added, add it
        if (switchError.code === 4902) {
          if (IS_MONAD) {
            await window.ethereum.request({
              method: 'wallet_addEthereumChain',
              params: [
                {
                  chainId: '0x27df',
                  chainName: 'Monad Testnet',
                  nativeCurrency: {
                    name: 'Monad',
                    symbol: 'MON',
                    decimals: 18,
                  },
                  rpcUrls: ['https://testnet-rcp.monad.xyz'],
                  blockExplorerUrls: ['https://testnet.monad.xyz'],
                },
              ],
            });
          } else {
            await window.ethereum.request({
              method: 'wallet_addEthereumChain',
              params: [
                {
                  chainId: '0x7a69',
                  chainName: 'Foundry (Local)',
                  nativeCurrency: {
                    name: 'Ether',
                    symbol: 'ETH',
                    decimals: 18,
                  },
                  rpcUrls: ['http://127.0.0.1:8545'],
                  blockExplorerUrls: [],
                },
              ],
            });
          }
        }
      }

      const [address] = await walletClient.requestAddresses();
      setWalletAddress(address);
      setLoading(false);
      showToast(`✓ Wallet connected: ${address.slice(0, 6)}...${address.slice(-4)}`, 'success');
    } catch (error: any) {
      setLoading(false);
      showToast(`❌ Connection failed: ${error.message}`, 'error');
    }
  };

  const fetchPosts = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/posts');
      if (!response.ok) throw new Error('Failed to fetch posts');
      const data = await response.json();
      setPosts(data);
    } catch (error: any) {
      console.error('Error fetching posts:', error);
    }
  };

  const fetchChainPosts = async () => {
    if (!CONTRACT_ADDRESS) {
      showToast('Contract address not configured', 'error');
      return;
    }

    try {
      const count = (await publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: postRegistryAbi,
        functionName: 'postCount',
      })) as bigint;

      const items: Post[] = [];
      for (let i = 0n; i < count; i++) {
        const post = (await publicClient.readContract({
          address: CONTRACT_ADDRESS,
          abi: postRegistryAbi,
          functionName: 'getPost',
          args: [i],
        })) as {
          content: string;
          author: `0x${string}`;
          timestamp: bigint;
          views: bigint;
          flags: bigint;
        };

        const views = Number(post.views);
        const flags = Number(post.flags);
        const ratio = views > 0 ? flags / views : 0;

        items.push({
          id: i.toString(),
          content: post.content,
          author: post.author,
          timestamp: new Date(Number(post.timestamp) * 1000).toISOString(),
          views,
          inappropriateCount: flags,
          inappropriateRatio: ratio,
          shouldHide: ratio > (flagThreshold / 100),
        });
      }
      setPosts(items.reverse());
    } catch (error: any) {
      console.error('Error fetching chain posts:', error);
    }
  };

  useEffect(() => {
    if (useChain) {
      fetchChainPosts();
      const interval = setInterval(fetchChainPosts, 5000);
      return () => clearInterval(interval);
    }

    fetchPosts();
    const interval = setInterval(fetchPosts, 3000);
    return () => clearInterval(interval);
  }, [useChain]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!content.trim()) {
      showToast('❌ Content cannot be empty', 'error');
      return;
    }

    if (!walletAddress) {
      showToast('❌ Please connect your wallet first', 'error');
      return;
    }

    setLoading(true);
    try {
      const walletClient = getWalletClient();
      if (!walletClient || !CONTRACT_ADDRESS) {
        throw new Error('Wallet client or contract not available');
      }

      showToast('⏳ Posting to blockchain...', 'info');
      const hash = await walletClient.writeContract({
        address: CONTRACT_ADDRESS,
        abi: postRegistryAbi,
        functionName: 'createPost',
        args: [content],
        account: walletAddress as `0x${string}`,
      });

      showToast(`✓ Post created! Hash: ${hash.slice(0, 10)}...`, 'success');
      setContent('');
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await fetchChainPosts();
    } catch (error: any) {
      showToast(`❌ Error: ${error.message}`, 'error');
      console.error('Error creating post:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTagInappropriate = async (postId: string) => {
    try {
      if (!walletAddress) {
        showToast('❌ Please connect your wallet first', 'error');
        return;
      }

      const walletClient = getWalletClient();
      if (!walletClient || !CONTRACT_ADDRESS) {
        throw new Error('Wallet client or contract not available');
      }

      showToast('⏳ Flagging post...', 'info');
      await walletClient.writeContract({
        address: CONTRACT_ADDRESS,
        abi: postRegistryAbi,
        functionName: 'flagPost',
        args: [BigInt(postId)],
        account: walletAddress as `0x${string}`,
      });

      showToast('✓ Post flagged!', 'success');
      await fetchChainPosts();
    } catch (error: any) {
      showToast(`❌ Error: ${error.message}`, 'error');
      console.error('Error tagging post:', error);
    }
  };

  const handleViewOnChain = async (postId: string) => {
    try {
      if (!walletAddress) {
        showToast('❌ Please connect your wallet first', 'error');
        return;
      }

      const walletClient = getWalletClient();
      if (!walletClient || !CONTRACT_ADDRESS) {
        throw new Error('Wallet client or contract not available');
      }

      await walletClient.writeContract({
        address: CONTRACT_ADDRESS,
        abi: postRegistryAbi,
        functionName: 'viewPost',
        args: [BigInt(postId)],
        account: walletAddress as `0x${string}`,
      });

      await fetchChainPosts();
    } catch (error: any) {
      showToast(`❌ Error: ${error.message}`, 'error');
      console.error('Error viewing post:', error);
    }
  };

  return (
    <div className="min-h-screen bg-[#424242]">
      {/* Toasts */}
      <div className="fixed top-4 right-4 z-50 max-w-sm">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            toast={toast}
            onClose={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
          />
        ))}
      </div>

      {/* Header */}
      <div className="border-b border-[#2a2a2a] bg-[#2e2e2e] px-6 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">🗳️ DecentraX</h1>
            <p className="text-gray-300 text-base">
              Decentralized Text Sharing with Democratic Moderation
            </p>
          </div>
          <p className="text-gray-400 text-3xl italic font-light">
            "I am all for free speech, but not everybody needs to talk."
          </p>
        </div>
      </div>

      {/* Main Layout: Two Columns */}
      <div className="flex h-[calc(100vh-100px)]">
        {/* Left Column: Compose Area */}
        <div className="w-[40%] border-r border-[#2a2a2a] bg-[#2e2e2e] flex flex-col">
          <div className="p-6 flex-1 overflow-y-auto">
            {/* Control Buttons */}
            <div className="bg-[#3a3a3a] border border-[#2a2a2a] rounded-lg p-4 mb-6">
              <button
                onClick={connectWallet}
                className={`w-full px-4 py-2 rounded text-sm font-semibold transition ${
                  walletAddress
                    ? 'bg-[#42baba] text-white'
                    : 'bg-[#2a2a2a] text-gray-300 hover:bg-[#3a3a3a]'
                }`}
              >
                {walletAddress
                  ? `✓ ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
                  : '🔗 Connect Wallet'}
              </button>
            </div>

            {/* Compose Form */}
            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label className="block text-gray-300 text-lg font-semibold mb-3">
                  Compose New Post
                </label>
                <textarea
                  placeholder="Share something... (text only)"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  disabled={loading}
                  className="w-full px-5 py-4 bg-[#2a2a2a] text-white text-lg rounded-lg border border-[#3a3a3a] h-48 focus:outline-none focus:border-[#42baba] focus:ring-1 focus:ring-[#42baba] disabled:opacity-50 resize-none transition leading-relaxed"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !walletAddress || !CONTRACT_ADDRESS}
                className="w-full bg-[#42baba] hover:bg-[#38a8a8] disabled:bg-[#3a3a3a] disabled:cursor-not-allowed text-white font-semibold py-4 text-lg rounded-lg transition shadow-lg disabled:shadow-none"
              >
                {loading ? '⏳ Publishing...' : '📤 Publish Post'}
              </button>
            </form>
          </div>

          {/* Flag Threshold Slider */}
          <div className="p-6 border-t border-[#2a2a2a] bg-[#2a2a2a]">
            <div className="mb-3">
              <div className="flex justify-between items-center mb-2">
                <label className="text-gray-300 text-base font-semibold">Flag Sensitivity</label>
                <span className="text-[#42baba] text-base font-bold">{flagThreshold}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={flagThreshold}
                onChange={(e) => setFlagThreshold(Number(e.target.value))}
                className="w-full h-2 bg-[#3a3a3a] rounded-lg appearance-none cursor-pointer slider"
                style={{
                  background: `linear-gradient(to right, #42baba 0%, #42baba ${flagThreshold}%, #3a3a3a ${flagThreshold}%, #3a3a3a 100%)`
                }}
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Strict (0%)</span>
                <span>Lenient (100%)</span>
              </div>
            </div>
            <p className="text-gray-500 text-sm">
              Posts are flagged when flag ratio exceeds {flagThreshold}%
            </p>
          </div>
        </div>

        {/* Right Column: Feed */}
        <div className="flex-1 flex flex-col bg-[#424242]">
          {/* Feed Header */}
          <div className="p-6 pb-4 border-b border-[#2a2a2a]">
            <h2 className="text-3xl font-bold text-white">
              Feed <span className="text-[#42baba]">({posts.length})</span>
            </h2>
          </div>

          {/* Feed Content */}
          <div className="flex-1 overflow-y-auto p-6 pt-4">
            <div className="space-y-4">
              {posts.length === 0 ? (
                <div className="bg-[#2e2e2e] rounded-lg p-12 text-center border border-[#2a2a2a]">
                  <p className="text-gray-400 text-xl">No posts yet... Be the first to post! 🎉</p>
                </div>
              ) : (
                posts.map((post) => {
                  // Dynamically calculate shouldHide based on current threshold
                  const shouldHide = post.inappropriateRatio > (flagThreshold / 100);
                  const isRevealed = revealedPosts.has(post.id);
                  const isCensored = shouldHide && !isRevealed;
                  
                  return (
                  <div
                    key={post.id}
                    className={`bg-[#2e2e2e] border rounded-lg p-6 transition hover:border-[#42baba] relative ${
                      shouldHide
                        ? 'border-red-900'
                        : 'border-[#2a2a2a]'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="font-semibold text-white text-xl">{post.author}</p>
                        <p className="text-base text-gray-400">
                          {new Date(post.timestamp).toLocaleString()}
                        </p>
                      </div>
                      {shouldHide && (
                        <span className="bg-red-900 text-gray-200 px-3 py-1 rounded-full text-sm font-semibold">
                          ⚠️ Flagged
                        </span>
                      )}
                    </div>

                    {isCensored ? (
                      <div 
                        className="relative cursor-pointer group mb-5"
                        onClick={() => {
                          const newRevealed = new Set(revealedPosts);
                          newRevealed.add(post.id);
                          setRevealedPosts(newRevealed);
                        }}
                      >
                        <p className="text-gray-100 text-xl break-words whitespace-pre-wrap leading-relaxed blur-lg select-none">
                          {post.content}
                        </p>
                        <div className="absolute inset-0 flex items-center justify-center bg-[#2e2e2e] bg-opacity-95 rounded-lg -my-2">
                          <div className="text-center p-6">
                            <p className="text-gray-300 text-lg font-semibold mb-2">⚠️ Sensitive Content</p>
                            <p className="text-gray-400 text-base mb-3">This post has been flagged by the community</p>
                            <button className="px-6 py-2 bg-[#42baba] hover:bg-[#38a8a8] text-white rounded-lg font-semibold transition group-hover:bg-[#38a8a8]">
                              Click to View
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : shouldHide ? (
                      <div>
                        <p className="text-gray-100 text-xl mb-3 break-words whitespace-pre-wrap leading-relaxed">{post.content}</p>
                        <button 
                          onClick={() => {
                            const newRevealed = new Set(revealedPosts);
                            newRevealed.delete(post.id);
                            setRevealedPosts(newRevealed);
                          }}
                          className="text-gray-400 hover:text-[#42baba] text-sm font-semibold transition mb-2"
                        >
                          🔒 Hide Content
                        </button>
                      </div>
                    ) : (
                      <p className="text-gray-100 text-xl mb-5 break-words whitespace-pre-wrap leading-relaxed">{post.content}</p>
                    )}

                    <div className="flex justify-between items-center text-base text-gray-400 mb-3">
                      <span>👁️ {post.views} views</span>
                      <span>
                        🚩 {post.inappropriateCount} ({(post.inappropriateRatio * 100).toFixed(1)}%)
                      </span>
                    </div>

                    <div className="w-full bg-[#2a2a2a] rounded-full h-2 mb-4">
                      <div
                        className={`h-2 rounded-full transition ${
                          post.inappropriateRatio > 0.5
                            ? 'bg-red-600'
                            : post.inappropriateRatio > 0.25
                            ? 'bg-yellow-600'
                            : 'bg-[#42baba]'
                        }`}
                        style={{
                          width: `${Math.min(post.inappropriateRatio * 100, 100)}%`,
                        }}
                      />
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => handleViewOnChain(post.id)}
                        disabled={!walletAddress || loading}
                        className="flex-1 bg-[#3a3a3a] hover:bg-[#42baba] disabled:opacity-50 disabled:cursor-not-allowed text-gray-300 hover:text-white py-3 rounded-lg text-base font-semibold transition"
                      >
                        👁️ View
                      </button>
                      <button
                        onClick={() => handleTagInappropriate(post.id)}
                        disabled={!walletAddress}
                        className="flex-1 bg-[#3a3a3a] hover:bg-red-900 disabled:opacity-50 disabled:cursor-not-allowed text-gray-300 hover:text-white py-3 rounded-lg text-base font-semibold transition"
                      >
                        🚩 Report
                      </button>
                    </div>

                    {post.hash && (
                      <p className="text-sm text-gray-500 mt-3 break-all">
                        Hash: {post.hash.substring(0, 16)}...
                      </p>
                    )}
                  </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
