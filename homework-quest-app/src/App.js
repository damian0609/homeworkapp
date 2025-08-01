import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
    getAuth, 
    onAuthStateChanged, 
    signOut,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword
} from 'firebase/auth';
import { 
    getFirestore, 
    collection, 
    doc, 
    addDoc, 
    setDoc, 
    getDoc,
    onSnapshot, 
    query, 
    where,
    updateDoc,
    deleteDoc,
    serverTimestamp,
    writeBatch
} from 'firebase/firestore';

// --- Firebase Configuration ---
// IMPORTANT: Replace with your actual Firebase configuration
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

// --- Firebase Initialization ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Firebase Paths (Simplified for release) ---
const paths = {
    user: (uid) => `users/${uid}`,
    tasks: () => 'tasks',
    task: (taskId) => `tasks/${taskId}`,
    cheers: () => 'cheers',
};

// --- Gemini API Helper ---
const callGeminiAPI = async (prompt, jsonSchema = null) => {
    const apiKey = process.env.REACT_APP_GEMINI_API_KEY;
    if (!apiKey) {
        console.error("Gemini API key is missing.");
        return null;
    }
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    const payload = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
    };

    if (jsonSchema) {
        payload.generationConfig = {
            responseMimeType: "application/json",
            responseSchema: jsonSchema,
        };
    }

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`API call failed with status: ${response.status}`);
        }

        const result = await response.json();
        if (result.candidates?.[0]?.content?.parts?.[0]?.text) {
            return result.candidates[0].content.parts[0].text;
        } else {
            console.error("Unexpected API response structure:", result);
            return null;
        }
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        return null;
    }
};

// --- SVG Icons ---
const MonsterIcon = ({ className }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
        <path d="M11.25 12.75a.75.75 0 000 1.5h1.5a.75.75 0 000-1.5h-1.5z" />
        <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM6.262 6.072a8.25 8.25 0 1111.476 11.476A8.25 8.25 0 016.262 6.072zM15.897 8.452a.75.75 0 011.06 1.06l-1.06-1.06zm-3.792 3.792a.75.75 0 010 1.06l-1.06-1.06a.75.75 0 011.06 0zm-2.122-2.122a.75.75 0 011.06 0l-1.06 1.06a.75.75 0 010-1.06zm5.934 5.934a.75.75 0 101.06-1.06l-1.06 1.06zm-7.07-1.06a.75.75 0 00-1.06 1.06l1.06-1.06zm1.06-7.07a.75.75 0 10-1.06 1.06l1.06-1.06z" clipRule="evenodd" />
    </svg>
);
const SparklesIcon = ({ className }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.898 20.572L16.5 21.75l-.398-1.178a3.375 3.375 0 00-2.456-2.456L12.5 18l1.178-.398a3.375 3.375 0 002.456-2.456L16.5 14.25l.398 1.178a3.375 3.375 0 002.456 2.456L20.5 18l-1.178.398a3.375 3.375 0 00-2.456 2.456z" />
    </svg>
);

// --- Auth Screen Component ---
function AuthScreen({ setModalMessage }) {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setModalMessage('');
        try {
            if (isLogin) {
                await signInWithEmailAndPassword(auth, email, password);
            } else {
                await createUserWithEmailAndPassword(auth, email, password);
            }
        } catch (error) {
            setModalMessage(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-blue-200 to-yellow-200">
            <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-2xl shadow-lg">
                <h2 className="text-2xl font-bold text-center text-gray-700">
                    {isLogin ? 'ログイン' : '新規登録'}
                </h2>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="メールアドレス"
                        required
                        className="w-full px-4 py-2 text-gray-700 bg-gray-100 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="パスワード"
                        required
                        className="w-full px-4 py-2 text-gray-700 bg-gray-100 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full px-4 py-2 font-bold text-white bg-blue-500 rounded-lg hover:bg-blue-600 focus:outline-none focus:bg-blue-600 disabled:bg-blue-300"
                    >
                        {loading ? '処理中...' : (isLogin ? 'ログイン' : '登録する')}
                    </button>
                </form>
                <p className="text-sm text-center text-gray-600">
                    {isLogin ? 'アカウントをお持ちでないですか？' : 'すでにアカウントをお持ちですか？'}
                    <button onClick={() => setIsLogin(!isLogin)} className="ml-1 font-bold text-blue-600 hover:underline">
                        {isLogin ? '新規登録' : 'ログイン'}
                    </button>
                </p>
            </div>
        </div>
    );
}


// --- Message Modal Component ---
function MessageModal({ message, onClose }) {
    if (!message) return null;
    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center">
                <p className="text-gray-800 mb-6 whitespace-pre-wrap">{message}</p>
                <button 
                    onClick={onClose} 
                    className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-8 rounded-lg"
                >
                    OK
                </button>
            </div>
        </div>
    );
}

// --- Main App Component ---
export default function App() {
    const [user, setUser] = useState(null);
    const [userData, setUserData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [modalMessage, setModalMessage] = useState('');

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (currentUser) {
                setUser(currentUser);
                const userDocRef = doc(db, paths.user(currentUser.uid));
                const unsubUser = onSnapshot(userDocRef, (docSnap) => {
                    if (docSnap.exists()) {
                        setUserData(docSnap.data());
                    } else {
                        setUserData({ uid: currentUser.uid }); // New user, role not set
                    }
                    setLoading(false);
                }, (error) => {
                    console.error("Error fetching user data:", error);
                    setModalMessage("ユーザーデータの読み込みに失敗しました。");
                    setLoading(false);
                });
                return () => unsubUser();
            } else {
                setUser(null);
                setUserData(null);
                setLoading(false);
            }
        });
        return () => unsubscribe();
    }, []);

    const handleSetRole = async (role) => {
        if (!user) return;
        const userDocRef = doc(db, paths.user(user.uid));
        const newUserData = {
            uid: user.uid,
            email: user.email,
            role: role,
            createdAt: serverTimestamp(),
            parentId: null,
            childId: null,
        };
        if (role === 'child') {
            newUserData.partnerMonster = {
                name: "タマゴン",
                level: 1,
                exp: 0,
                maxExp: 10,
            };
        }
        await setDoc(userDocRef, newUserData, { merge: true });
    };

    const handleLinkParent = async (parentId) => {
        if (!user || !userData || userData.role !== 'child') return;
        if (!parentId || !parentId.trim()) {
            setModalMessage("保護者のIDを入力してください。");
            return;
        }
        
        const parentDocRef = doc(db, paths.user(parentId));
        const parentDocSnap = await getDoc(parentDocRef);

        if (parentDocSnap.exists() && parentDocSnap.data().role === 'parent') {
            const childDocRef = doc(db, paths.user(user.uid));
            await updateDoc(childDocRef, { parentId: parentId });
            setModalMessage("保護者と連携しました！保護者の方にあなたのIDを伝えて、設定を完了してもらってください。");
        } else {
            setModalMessage("正しい保護者のIDが見つかりませんでした。");
        }
    };
    
    const handleGoBack = async () => {
        if (!user) return;
        const userDocRef = doc(db, paths.user(user.uid));
        await updateDoc(userDocRef, { role: null, childId: null, parentId: null });
    };

    if (loading) {
        return <div className="flex items-center justify-center h-screen bg-blue-50"><p className="text-lg text-blue-800">読み込み中...</p></div>;
    }
    
    return (
        <div className="min-h-screen bg-yellow-50 font-sans text-gray-800">
            <MessageModal message={modalMessage} onClose={() => setModalMessage('')} />
            {!user ? (
                <AuthScreen setModalMessage={setModalMessage} />
            ) : (
                <>
                    <Header user={user} userData={userData} />
                    <main className="p-4 md:p-8">
                        {(!userData || !userData.role) && <RoleSelectionScreen onSelect={handleSetRole} />}
                        {userData?.role === 'parent' && <ParentDashboard user={user} userData={userData} onGoBack={handleGoBack} setModalMessage={setModalMessage} />}
                        {userData?.role === 'child' && <ChildDashboard user={user} userData={userData} onLinkParent={handleLinkParent} onGoBack={handleGoBack} />}
                    </main>
                </>
            )}
        </div>
    );
}

// --- Components ---

function Header({ user, userData }) {
    return (
        <header className="bg-blue-500 text-white p-4 shadow-md flex justify-between items-center">
            <div className="flex items-center space-x-2">
                <MonsterIcon className="w-8 h-8 text-yellow-300"/>
                <h1 className="text-xl md:text-2xl font-bold">宿題冒険クエスト</h1>
            </div>
            <div className="text-right">
                <p className="text-sm">{userData?.role === 'parent' ? '保護者モード' : '冒険者モード'}</p>
                <button onClick={() => signOut(auth)} className="text-xs bg-red-500 hover:bg-red-600 text-white font-bold py-1 px-2 rounded mt-1">
                    ログアウト
                </button>
            </div>
        </header>
    );
}

function RoleSelectionScreen({ onSelect }) {
    return (
        <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-b from-blue-200 to-yellow-200 -mt-24">
            <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
                <h2 className="text-2xl font-bold mb-6 text-gray-700">はじめに、あなたの役割を選んでください</h2>
                <div className="flex justify-center space-x-4">
                    <button onClick={() => onSelect('parent')} className="w-40 bg-blue-500 hover:bg-blue-600 text-white font-bold py-4 px-6 rounded-lg transition-transform transform hover:scale-105">
                        保護者の方
                    </button>
                    <button onClick={() => onSelect('child')} className="w-40 bg-green-500 hover:bg-green-600 text-white font-bold py-4 px-6 rounded-lg transition-transform transform hover:scale-105">
                        お子様
                    </button>
                </div>
            </div>
        </div>
    );
}

// --- Parent Components ---

function ParentDashboard({ user, userData, onGoBack, setModalMessage }) {
    const [tasks, setTasks] = useState([]);
    const [tempChildId, setTempChildId] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const childId = userData?.childId;

    useEffect(() => {
        if (!childId) return;
        
        const tasksQuery = query(collection(db, paths.tasks()), where("assignedTo", "==", childId));
        const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
            const tasksData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setTasks(tasksData);
        });

        return () => unsubscribeTasks();
    }, [childId]);

    const handleSetChildId = async () => {
        if (!tempChildId.trim()) {
            setModalMessage('お子様のIDを入力してください。');
            return;
        }
        const parentDocRef = doc(db, paths.user(user.uid));
        await updateDoc(parentDocRef, { childId: tempChildId });
        setModalMessage('お子様と連携しました！');
    };

    const handleAddTask = async (title, points = 10) => {
        if (!title.trim() || !childId) return;
        await addDoc(collection(db, paths.tasks()), {
            title, status: 'todo', createdBy: user.uid, assignedTo: childId,
            createdAt: serverTimestamp(), points, exp_awarded: false,
        });
    };

    const handleBreakdownTask = async (taskTitle) => {
        if (!taskTitle.trim()) {
            setModalMessage('まず大きな宿題を入力してください。');
            return;
        }
        setIsGenerating(true);
        const prompt = `「${taskTitle}」という宿題を、子供が取り組みやすいように、2〜4個の具体的なステップに分解してください。各ステップは短く、分かりやすい言葉で表現してください。`;
        const schema = {
            type: "OBJECT",
            properties: {
                subtasks: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            title: { type: "STRING" }
                        },
                        required: ["title"]
                    }
                }
            },
            required: ["subtasks"]
        };

        const result = await callGeminiAPI(prompt, schema);
        setIsGenerating(false);

        if (result) {
            try {
                const parsedResult = JSON.parse(result);
                if (parsedResult.subtasks && parsedResult.subtasks.length > 0) {
                    const batch = writeBatch(db);
                    parsedResult.subtasks.forEach(subtask => {
                        const newTaskRef = doc(collection(db, paths.tasks()));
                        batch.set(newTaskRef, {
                            title: subtask.title, status: 'todo', createdBy: user.uid, assignedTo: childId,
                            createdAt: serverTimestamp(), points: 5, exp_awarded: false,
                        });
                    });
                    await batch.commit();
                    setModalMessage(`「${taskTitle}」を複数の宿題に分けました！`);
                } else {
                    setModalMessage('宿題をうまく分けられませんでした。違う言葉で試してみてください。');
                }
            } catch (e) {
                console.error("Error parsing Gemini response:", e);
                setModalMessage('AIの応答を解析できませんでした。');
            }
        } else {
            setModalMessage('AIアシスタントの呼び出しに失敗しました。');
        }
    };
    
    const sendCheer = async (message, stampId = 'stamp_cheer') => {
        if (!message.trim() || !childId) return;
        await addDoc(collection(db, paths.cheers()), {
            message, stampId, from: user.uid, to: childId, isRead: false,
            createdAt: serverTimestamp(),
        });
    };

    const handleApproveTask = async (taskId) => {
        if(!childId) return;
        const taskRef = doc(db, paths.task(taskId));
        await updateDoc(taskRef, { status: 'completed' });
    };
    
    const handleDeleteTask = async (taskId) => {
        if (!childId) return;
        await deleteDoc(doc(db, paths.task(taskId)));
    };

    if (!childId) {
        return (
            <div className="bg-white p-6 rounded-lg shadow-md text-center relative">
                 <button onClick={onGoBack} className="absolute top-4 left-4 text-sm text-blue-600 hover:text-blue-800 font-semibold flex items-center">
                    <span className="mr-1">&larr;</span> 戻る
                </button>
                <h3 className="text-xl font-bold text-gray-700 mb-2 mt-8">お子様と連携しましょう</h3>
                <p className="text-gray-600 mb-4">お子様のIDを入力して連携してください。</p>
                <div className="flex space-x-2 mb-6 max-w-sm mx-auto">
                    <input 
                        type="text"
                        value={tempChildId}
                        onChange={(e) => setTempChildId(e.target.value)}
                        placeholder="お子様のID"
                        className="flex-grow p-2 border border-gray-300 rounded-lg"
                    />
                    <button onClick={handleSetChildId} className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg">連携</button>
                </div>
                <p className="text-gray-500">あなたのID:</p>
                <div className="bg-gray-100 p-2 rounded font-mono text-lg my-2 break-all">{user.uid}</div>
            </div>
        );
    }
    
    const pendingTasks = tasks.filter(task => task.status === 'pending_approval');
    const otherTasks = tasks.filter(task => task.status !== 'pending_approval');

    return (
        <div className="relative">
            <button onClick={onGoBack} className="absolute -top-4 right-0 text-sm text-blue-600 hover:text-blue-800 font-semibold flex items-center">
                <span className="mr-1">&larr;</span> 役割選択に戻る
            </button>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <TaskCreator onAddTask={handleAddTask} onBreakdownTask={handleBreakdownTask} isGenerating={isGenerating} />
                    {pendingTasks.length > 0 && (
                        <div className="bg-white p-6 rounded-lg shadow-md mt-6">
                            <h3 className="text-xl font-bold text-yellow-600 mb-4">承認待ちの宿題</h3>
                            <ul className="space-y-3">
                                {pendingTasks.map(task => (
                                    <li key={task.id} className="flex items-center justify-between bg-yellow-100 p-3 rounded-lg">
                                        <span className="text-gray-800">{task.title}</span>
                                        <button onClick={() => handleApproveTask(task.id)} className="bg-green-500 hover:bg-green-600 text-white font-bold py-1 px-3 rounded-full text-sm">よくできました！</button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <TaskList tasks={otherTasks} onDeleteTask={handleDeleteTask} />
                </div>
                <div>
                    <CheerSender onSendCheer={sendCheer} />
                </div>
            </div>
        </div>
    );
}

function TaskCreator({ onAddTask, onBreakdownTask, isGenerating }) {
    const [title, setTitle] = useState('');
    
    const handleSubmit = (e) => {
        e.preventDefault();
        onAddTask(title);
        setTitle('');
    };

    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-xl font-bold text-blue-800 mb-4">新しい宿題（モンスター）を追加</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
                <input 
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例：読書感想文"
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-400 focus:outline-none"
                />
                <div className="flex space-x-2">
                    <button type="submit" className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg">１つ追加</button>
                    <button 
                        type="button" 
                        onClick={() => onBreakdownTask(title)}
                        disabled={isGenerating}
                        className="flex-1 bg-purple-500 hover:bg-purple-600 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center disabled:bg-purple-300"
                    >
                        <SparklesIcon className="w-5 h-5 mr-2" />
                        {isGenerating ? '考え中...' : '宿題を分解 ✨'}
                    </button>
                </div>
            </form>
        </div>
    );
}

function TaskList({ tasks, onDeleteTask }) {
    const statusMap = {
        todo: { text: 'これから', color: 'bg-gray-200 text-gray-700' },
        in_progress: { text: '挑戦中', color: 'bg-blue-200 text-blue-800' },
        completed: { text: '完了！', color: 'bg-green-200 text-green-800' },
        pending_approval: { text: '承認待ち', color: 'bg-yellow-200 text-yellow-800' }
    };

    return (
        <div className="bg-white p-6 rounded-lg shadow-md mt-6">
            <h3 className="text-xl font-bold text-blue-800 mb-4">宿題リスト</h3>
            {tasks.length === 0 ? (
                <p className="text-gray-500">追加された宿題はありません。</p>
            ) : (
                <ul className="space-y-3">
                    {tasks.map(task => (
                        <li key={task.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                            <span className="text-gray-800">{task.title}</span>
                            <div className="flex items-center space-x-2">
                                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusMap[task.status]?.color || ''}`}>
                                    {statusMap[task.status]?.text || '不明'}
                                </span>
                                <button onClick={() => onDeleteTask(task.id)} className="text-red-500 hover:text-red-700 text-xs">削除</button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function CheerSender({ onSendCheer }) {
    const [message, setMessage] = useState('');
    const quickCheers = ["がんばれ！", "えらいね！", "そのちょうし！", "ファイト！"];

    const handleSubmit = (e) => {
        e.preventDefault();
        onSendCheer(message);
        setMessage('');
    };

    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-xl font-bold text-pink-600 mb-4">応援メッセージを送る</h3>
            <form onSubmit={handleSubmit} className="flex space-x-2 mb-4">
                <input 
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="メッセージを入力"
                    className="flex-grow p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-400 focus:outline-none"
                />
                <button type="submit" className="bg-pink-500 hover:bg-pink-600 text-white font-bold py-2 px-4 rounded-lg">送信</button>
            </form>
            <div className="flex flex-wrap gap-2">
                {quickCheers.map(cheer => (
                    <button key={cheer} onClick={() => onSendCheer(cheer)} className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-sm font-semibold py-1 px-3 rounded-full">
                        {cheer}
                    </button>
                ))}
            </div>
        </div>
    );
}


// --- Child Components ---

function ChildDashboard({ user, userData, onLinkParent, onGoBack }) {
    const [tasks, setTasks] = useState([]);
    const [cheers, setCheers] = useState([]);
    const [showCheers, setShowCheers] = useState(false);
    
    const parentId = userData?.parentId;

    useEffect(() => {
        if (!user) return;

        const tasksQuery = query(collection(db, paths.tasks()), where("assignedTo", "==", user.uid), where("status", "in", ["todo", "in_progress"]));
        const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
            const tasksData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setTasks(tasksData);
        });
        
        const cheersQuery = query(collection(db, paths.cheers()), where("to", "==", user.uid));
        const unsubscribeCheers = onSnapshot(cheersQuery, (snapshot) => {
            const cheersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setCheers(cheersData.sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds));
        });

        return () => {
            unsubscribeTasks();
            unsubscribeCheers();
        };
    }, [user]);

    useEffect(() => {
        if (!user || !userData?.partnerMonster) return;

        const q = query(collection(db, paths.tasks()), 
            where("assignedTo", "==", user.uid),
            where("status", "==", "completed"),
            where("exp_awarded", "==", false)
        );

        const unsubscribe = onSnapshot(q, async (snapshot) => {
            if (snapshot.empty) return;

            const batch = writeBatch(db);
            let { exp, level, maxExp, name } = userData.partnerMonster;
            let totalPoints = 0;
            const completedTasks = [];

            snapshot.docs.forEach(taskDoc => {
                const taskData = taskDoc.data();
                totalPoints += taskData.points || 10;
                completedTasks.push(taskData.title);
                batch.update(doc(db, paths.task(taskDoc.id)), { exp_awarded: true });
            });

            exp += totalPoints;
            let leveledUp = false;
            while (exp >= maxExp) {
                level += 1;
                exp -= maxExp;
                maxExp = Math.floor(maxExp * 1.5);
                leveledUp = true;
            }

            const userDocRef = doc(db, paths.user(user.uid));
            batch.update(userDocRef, {
                "partnerMonster.exp": exp,
                "partnerMonster.level": level,
                "partnerMonster.maxExp": maxExp,
            });

            const mainTaskTitle = completedTasks[0];
            const prompt = `子供の宿題「${mainTaskTitle}」が終わりました。レベル${level}のパートナーモンスター「${name}」が、この宿題モンスターを倒した活躍を、50文字程度の短く、楽しく、子供向けの冒険物語にしてください。`;
            const story = await callGeminiAPI(prompt);
            if (story) {
                const cheerRef = doc(collection(db, paths.cheers()));
                batch.set(cheerRef, {
                    message: story, stampId: 'stamp_story', from: 'system', to: user.uid,
                    isRead: false, createdAt: serverTimestamp(),
                });
            }
            if (leveledUp) {
                const cheerRef = doc(collection(db, paths.cheers()));
                batch.set(cheerRef, {
                    message: `やったー！ ${name}がレベル${level}に進化した！`, stampId: 'stamp_levelup', from: 'system', to: user.uid,
                    isRead: false, createdAt: serverTimestamp(),
                });
            }

            await batch.commit();
        });

        return () => unsubscribe();
    }, [user, userData]);

    const handleStartTask = async (taskId) => {
        await updateDoc(doc(db, paths.task(taskId)), { status: 'in_progress' });
    };

    const handleCompleteTask = async (taskId) => {
        await updateDoc(doc(db, paths.task(taskId)), { status: 'pending_approval' });
    };
    
    const handleReadCheers = async () => {
        setShowCheers(true);
        const unreadCheers = cheers.filter(c => !c.isRead);
        if (unreadCheers.length === 0) return;

        const batch = writeBatch(db);
        unreadCheers.forEach(cheer => {
            const cheerRef = doc(db, paths.cheers(), cheer.id);
            batch.update(cheerRef, { isRead: true });
        });
        await batch.commit();
    };

    if (!parentId) {
        return <LinkParentScreen onLink={onLinkParent} user={user} onGoBack={onGoBack} />;
    }
    
    const unreadCheersCount = cheers.filter(c => !c.isRead).length;

    return (
        <div className="space-y-8 relative">
             <button onClick={onGoBack} className="absolute -top-2 right-0 text-sm text-blue-600 hover:text-blue-800 font-semibold flex items-center">
                <span className="mr-1">&larr;</span> 役割選択に戻る
            </button>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                <PartnerMonster monster={userData.partnerMonster} />
                <div className="md:col-span-2">
                    <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-2xl font-bold text-green-800">宿題モンスターに挑戦！</h2>
                            <button onClick={handleReadCheers} className="relative bg-pink-500 hover:bg-pink-600 text-white font-bold py-2 px-4 rounded-full transition-transform transform hover:scale-105">
                                <span>メッセージBOX</span>
                                {unreadCheersCount > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-6 w-6 flex items-center justify-center border-2 border-white">
                                        {unreadCheersCount}
                                    </span>
                                )}
                            </button>
                        </div>
                        {tasks.length === 0 ? (
                            <p className="text-center text-gray-600 py-8">すべてのモンスターを倒した！新しい宿題を待とう！</p>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {tasks.map(task => (
                                    <TaskCard key={task.id} task={task} onStart={handleStartTask} onComplete={handleCompleteTask} />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {showCheers && <CheerModal cheers={cheers} onClose={() => setShowCheers(false)} />}
        </div>
    );
}

function LinkParentScreen({ onLink, user, onGoBack }) {
    const [parentId, setParentId] = useState('');

    return (
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md mx-auto text-center relative">
            <button onClick={onGoBack} className="absolute top-4 left-4 text-sm text-blue-600 hover:text-blue-800 font-semibold flex items-center">
                <span className="mr-1">&larr;</span> 戻る
            </button>
            <h3 className="text-xl font-bold text-gray-700 mb-2 mt-8">保護者と連携しよう</h3>
            <p className="text-gray-600 mb-4">保護者の方のIDを入力してください。</p>
            <div className="flex space-x-2 mb-6">
                <input 
                    type="text"
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    placeholder="保護者ID"
                    className="flex-grow p-2 border border-gray-300 rounded-lg"
                />
                <button onClick={() => onLink(parentId)} className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-lg">連携する</button>
            </div>
            <p className="text-gray-500">あなたのID:</p>
            <div className="bg-gray-100 p-2 rounded font-mono text-sm my-2 break-all">{user.uid}</div>
        </div>
    );
}

function PartnerMonster({ monster }) {
    if (!monster) return null;
    const expPercentage = monster.maxExp > 0 ? (monster.exp / monster.maxExp) * 100 : 0;
    const monsterImages = [
        "🥚", // Level 1-2
        "🐣", // Level 3-4
        "🦖", // Level 5-7
        "🐉", // Level 8-10
        "🐲", // Level 11+
    ];
    const monsterImage = monster.level >= 11 ? monsterImages[4] : monster.level >= 8 ? monsterImages[3] : monster.level >= 5 ? monsterImages[2] : monster.level >= 3 ? monsterImages[1] : monsterImages[0];

    return (
        <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg text-center flex flex-col justify-between h-full">
            <div>
                <h3 className="text-lg font-bold text-purple-800">パートナーモンスター</h3>
                <div className="my-4 text-7xl animate-bounce">{monsterImage}</div>
                <p className="text-2xl font-bold">{monster.name}</p>
                <p className="text-yellow-600 font-semibold">レベル {monster.level}</p>
            </div>
            <div>
                <p className="text-sm text-gray-600 mt-4">次のレベルまで</p>
                <div className="w-full bg-gray-200 rounded-full h-4 mt-1">
                    <div className="bg-yellow-400 h-4 rounded-full" style={{ width: `${expPercentage}%` }}></div>
                </div>
                <p className="text-xs text-gray-500 mt-1">{monster.exp} / {monster.maxExp} EXP</p>
            </div>
        </div>
    );
}

function TaskCard({ task, onStart, onComplete }) {
    return (
        <div className="bg-blue-100 border-2 border-blue-300 p-4 rounded-xl shadow-md flex flex-col justify-between h-full text-center hover:shadow-lg transition-shadow">
            <div className="flex-grow">
                <MonsterIcon className="w-12 h-12 mx-auto text-blue-600 mb-2"/>
                <h4 className="font-bold text-blue-800">{task.title}</h4>
            </div>
            <div className="mt-4">
                {task.status === 'todo' && (
                    <button onClick={() => onStart(task.id)} className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-lg">挑戦する</button>
                )}
                {task.status === 'in_progress' && (
                    <button onClick={() => onComplete(task.id)} className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-lg animate-pulse">完了！</button>
                )}
            </div>
        </div>
    );
}

function CheerModal({ cheers, onClose }) {
    const stampMap = {
        stamp_cheer: '💌',
        stamp_levelup: '🎉',
        stamp_story: '📖'
    };
    const colorMap = {
        stamp_cheer: 'bg-pink-50 border-pink-300',
        stamp_levelup: 'bg-yellow-100 border-yellow-400',
        stamp_story: 'bg-blue-50 border-blue-300'
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[80vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-2xl font-bold text-pink-600">メッセージBOX</h3>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-800 font-bold text-2xl">&times;</button>
                </div>
                <ul className="space-y-4">
                    {cheers.map(cheer => (
                        <li key={cheer.id} className={`p-4 rounded-lg border-l-4 ${colorMap[cheer.stampId] || 'bg-gray-50 border-gray-300'}`}>
                           <div className="flex items-start space-x-3">
                                <div className="text-2xl">
                                    {stampMap[cheer.stampId] || '💬'}
                                </div>
                                <div>
                                    <p className="font-semibold text-gray-800">{cheer.message}</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                        {cheer.createdAt?.toDate().toLocaleString('ja-JP')}
                                    </p>
                                </div>
                           </div>
                        </li>
                    ))}
                     {cheers.length === 0 && <p className="text-gray-500 text-center py-4">まだメッセージはありません。</p>}
                </ul>
            </div>
        </div>
    );
}
