import React, { useState, useEffect } from 'react';
import { 
  Plus, Check, ExternalLink, Trash2, ChevronDown, ChevronUp, 
  Star, ShoppingBag, Tv, Gift, Edit3, X 
} from 'lucide-react';
// ※ご自身の環境のSupabaseクライアントのパスに合わせて変更してください
import { supabase } from '../lib/supabaseClient'; 

const CATEGORIES = [
  { id: 'daily', label: '日用品・食材', icon: ShoppingBag },
  { id: 'appliance', label: '家電・家具', icon: Tv },
  { id: 'wish', label: 'おねだり', icon: Gift },
];

export default function ShoppingListTab({ currentUser = 'しゅん' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('daily');
  const [activeUser, setActiveUser] = useState(currentUser);

  // 新規入力フォーム状態
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [url, setUrl] = useState('');
  const [memo, setMemo] = useState('');
  const [priority, setPriority] = useState(2);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // 購入済みリストの開閉・編集モーダル状態
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // 初回データ取得 & リアルタイム購読
  useEffect(() => {
    fetchItems();

    const subscription = supabase
      .channel('shopping_items_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items' }, () => {
        fetchItems();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  const fetchItems = async () => {
    const { data, error } = await supabase
      .from('shopping_items')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setItems(data);
    }
    setLoading(false);
  };

  // アイテム追加
  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newItem = {
      title: title.trim(),
      category: activeTab,
      price: price ? parseInt(price, 10) : null,
      url: url.trim() || null,
      memo: memo.trim() || null,
      priority: activeTab === 'wish' ? priority : 2,
      added_by: activeUser,
      is_completed: false,
    };

    // 楽観的UI更新（待たずに画面に反映）
    const tempId = crypto.randomUUID();
    setItems([{ ...newItem, id: tempId }, ...items]);
    
    // フォームリセット
    setTitle('');
    setPrice('');
    setUrl('');
    setMemo('');
    setPriority(2);
    setIsDetailsOpen(false);

    const { data, error } = await supabase
      .from('shopping_items')
      .insert([newItem])
      .select()
      .single();

    if (!error && data) {
      setItems((prev) => prev.map((item) => (item.id === tempId ? data : item)));
    } else {
      fetchItems(); // エラー時は再取得
    }
  };

  // 購入済みトグル
  const toggleComplete = async (item) => {
    const updatedStatus = !item.is_completed;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_completed: updatedStatus } : i))
    );

    await supabase
      .from('shopping_items')
      .update({ is_completed: updatedStatus })
      .eq('id', item.id);
  };

  // 削除
  const handleDelete = async (id) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await supabase.from('shopping_items').delete().eq('id', id);
  };

  // 編集保存
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem || !editingItem.title.trim()) return;

    const updates = {
      title: editingItem.title.trim(),
      price: editingItem.price ? parseInt(editingItem.price, 10) : null,
      url: editingItem.url?.trim() || null,
      memo: editingItem.memo?.trim() || null,
      priority: editingItem.priority,
    };

    setItems((prev) =>
      prev.map((i) => (i.id === editingItem.id ? { ...i, ...updates } : i))
    );
    setEditingItem(null);

    await supabase
      .from('shopping_items')
      .update(updates)
      .eq('id', editingItem.id);
  };

  // 現在のタブでフィルタリング
  const currentTabItems = items.filter((item) => item.category === activeTab);
  const activeItems = currentTabItems.filter((item) => !item.is_completed);
  const completedItems = currentTabItems.filter((item) => item.is_completed);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900 pb-24 font-sans">
      {/* ヘッダー */}
      <header className="sticky top-0 z-10 bg-[#FAFAFA]/90 backdrop-blur-md border-b border-neutral-200/70 px-4 py-3.5">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold tracking-tight text-neutral-900">
              買い物・おねだりリスト
            </h1>
            <p className="text-[11px] text-neutral-400 mt-0.5">しゅん ＆ ゆう</p>
          </div>

          {/* 操作ユーザー切替 */}
          <div className="flex bg-neutral-200/70 p-0.5 rounded-full">
            {['しゅん', 'ゆう'].map((user) => (
              <button
                key={user}
                type="button"
                onClick={() => setActiveUser(user)}
                className={`px-3 py-1 text-xs font-medium rounded-full transition-all ${
                  activeUser === user
                    ? 'bg-neutral-900 text-white shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                {user}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-5 space-y-6">
        {/* カテゴリータブ */}
        <div className="grid grid-cols-3 gap-1.5 bg-neutral-200/60 p-1 rounded-xl">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = activeTab === cat.id;
            const count = items.filter((i) => i.category === cat.id && !i.is_completed).length;

            return (
              <button
                key={cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                  isSelected
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
                {count > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isSelected ? 'bg-neutral-900 text-white' : 'bg-neutral-300/70 text-neutral-600'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 追加フォーム */}
        <form onSubmit={handleAddItem} className="bg-white border border-neutral-200/80 rounded-2xl p-3.5 transition-all">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${CATEGORIES.find((c) => c.id === activeTab)?.label}を追加...`}
              className="flex-1 bg-transparent text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!title.trim()}
              className="bg-neutral-900 text-white px-3.5 py-1.5 rounded-xl text-xs font-medium hover:bg-neutral-800 disabled:opacity-30 transition-all flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              追加
            </button>
          </div>

          {/* 詳細開閉ボタン */}
          <div className="mt-2.5 pt-2 border-t border-neutral-100 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setIsDetailsOpen(!isDetailsOpen)}
              className="text-[11px] text-neutral-400 hover:text-neutral-700 flex items-center gap-1 transition-colors"
            >
              {isDetailsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {isDetailsOpen ? '詳細を閉じる' : '詳細を追加（金額・URL・メモ）'}
            </button>
          </div>

          {/* 任意入力フィールド */}
          {isDetailsOpen && (
            <div className="mt-3 space-y-2.5 pt-1 animate-fadeIn">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="目安金額（円）"
                  className="bg-neutral-50 border border-neutral-200/70 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-neutral-400"
                />
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="参考URL"
                  className="bg-neutral-50 border border-neutral-200/70 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-neutral-400"
                />
              </div>

              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="一言メモ（欲しい理由・サイズ・銘柄など）"
                className="w-full bg-neutral-50 border border-neutral-200/70 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-neutral-400"
              />

              {activeTab === 'wish' && (
                <div className="flex items-center justify-between bg-neutral-50 border border-neutral-200/70 rounded-lg px-2.5 py-1.5">
                  <span className="text-xs text-neutral-500">本気度</span>
                  <div className="flex gap-1">
                    {[1, 2, 3].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setPriority(star)}
                        className="p-0.5"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= priority
                              ? 'fill-neutral-800 text-neutral-800'
                              : 'text-neutral-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* 未購入リスト */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-medium text-neutral-400">
              リスト一覧（{activeItems.length}件）
            </h2>
          </div>

          {loading ? (
            <div className="text-center py-8 text-xs text-neutral-400">読み込み中...</div>
          ) : activeItems.length === 0 ? (
            <div className="text-center py-10 bg-white border border-neutral-200/60 rounded-2xl">
              <p className="text-xs text-neutral-400">登録されているアイテムはありません</p>
            </div>
          ) : (
            activeItems.map((item) => (
              <div
                key={item.id}
                className="group bg-white border border-neutral-200/80 rounded-2xl p-3.5 transition-all hover:border-neutral-300"
              >
                <div className="flex items-start gap-3">
                  {/* チェックボックス */}
                  <button
                    onClick={() => toggleComplete(item)}
                    className="mt-0.5 w-5 h-5 rounded-full border border-neutral-300 flex items-center justify-center hover:border-neutral-800 transition-colors shrink-0"
                  >
                    <Check className="w-3 h-3 text-transparent group-hover:text-neutral-300" />
                  </button>

                  {/* コンテンツ */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-neutral-900 leading-snug break-words">
                        {item.title}
                      </p>

                      {/* アクションボタン */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setEditingItem(item)}
                          className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg"
                          title="編集"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1 text-neutral-400 hover:text-red-600 rounded-lg"
                          title="削除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 一言メモ（ある場合のみ） */}
                    {item.memo && (
                      <p className="mt-1.5 text-xs text-neutral-600 bg-neutral-100/80 px-2.5 py-1.5 rounded-lg leading-relaxed">
                        {item.memo}
                      </p>
                    )}

                    {/* メタ情報（金額・URL・星・登録者） */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="text-neutral-400">
                        登録者：{item.added_by}
                      </span>

                      {item.category === 'wish' && (
                        <span className="flex items-center gap-0.5 text-neutral-700 bg-neutral-100 px-1.5 py-0.5 rounded">
                          {Array.from({ length: item.priority || 2 }).map((_, idx) => (
                            <Star key={idx} className="w-2.5 h-2.5 fill-neutral-700" />
                          ))}
                        </span>
                      )}

                      {item.price && (
                        <span className="font-mono text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded">
                          ¥{item.price.toLocaleString()}
                        </span>
                      )}

                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-neutral-600 hover:text-neutral-900 underline underline-offset-2"
                        >
                          <span>商品ページ</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* 購入済みリスト（折りたたみ） */}
        {completedItems.length > 0 && (
          <div className="pt-2">
            <button
              onClick={() => setShowCompleted(!showCompleted)}
              className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700 px-1 py-1"
            >
              {showCompleted ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>購入済み（{completedItems.length}件）</span>
            </button>

            {showCompleted && (
              <div className="mt-2 space-y-2">
                {completedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between bg-neutral-100/70 border border-neutral-200/50 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        onClick={() => toggleComplete(item)}
                        className="w-5 h-5 rounded-full bg-neutral-800 text-white flex items-center justify-center shrink-0"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <span className="text-xs text-neutral-400 line-through truncate">
                        {item.title}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="text-neutral-400 hover:text-red-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 編集モーダル */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">アイテムの編集</h3>
              <button onClick={() => setEditingItem(null)} className="text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">商品名（必須）</label>
                <input
                  type="text"
                  required
                  value={editingItem.title}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-neutral-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">目安金額（円）</label>
                  <input
                    type="number"
                    value={editingItem.price || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-neutral-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">参考URL</label>
                  <input
                    type="url"
                    value={editingItem.url || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, url: e.target.value })}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-neutral-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">一言メモ</label>
                <input
                  type="text"
                  value={editingItem.memo || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, memo: e.target.value })}
                  className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-neutral-800"
                />
              </div>

              {editingItem.category === 'wish' && (
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">本気度</label>
                  <div className="flex gap-1.5">
                    {[1, 2, 3].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setEditingItem({ ...editingItem, priority: star })}
                        className="p-1"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= (editingItem.priority || 2)
                              ? 'fill-neutral-800 text-neutral-800'
                              : 'text-neutral-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-xs text-neutral-500 hover:text-neutral-800"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-900 text-white text-xs font-medium rounded-xl hover:bg-neutral-800"
                >
                  保存する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
