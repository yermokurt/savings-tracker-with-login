import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

export default function SavingsApp() {
    const [user, setUser] = useState(null)
    const [profile, setProfile] = useState(null)
    const [allProfiles, setAllProfiles] = useState({}) // Store all user profiles
    const [savings, setSavings] = useState([])
    const [amount, setAmount] = useState('')
    const [category, setCategory] = useState('')
    const [loading, setLoading] = useState(true)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loginError, setLoginError] = useState('')
    const [showProfileEdit, setShowProfileEdit] = useState(false)
    const [editingName, setEditingName] = useState('')
    const [uploading, setUploading] = useState(false)

    useEffect(() => {
        async function checkUser() {
            const { data: { session } } = await supabase.auth.getSession()
            setUser(session?.user ?? null)
            if (session?.user) {
                await fetchProfile(session.user.id)
                await fetchAllProfiles()
                fetchSavings()
            }
            setLoading(false)
        }
        checkUser()
    }, [])

    async function fetchProfile(userId) {
        const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single()

        if (data) {
            setProfile(data)
        } else {
            // Create profile if it doesn't exist
            const { data: newProfile } = await supabase
                .from('profiles')
                .insert([{ id: userId, full_name: user?.email?.split('@')[0] || 'User' }])
                .select()
                .single()
            setProfile(newProfile)
        }
    }

    async function fetchAllProfiles() {
        const { data } = await supabase
            .from('profiles')
            .select('*')

        if (data) {
            const profileLookup = {}
            data.forEach(p => {
                profileLookup[p.id] = p
            })
            setAllProfiles(profileLookup)
        }
    }

    async function fetchSavings() {
        const { data } = await supabase.from('savings').select('*').order('created_at', { ascending: false })
        setSavings(data || [])
    }

    async function addSavings(e) {
        e.preventDefault()
        const { error } = await supabase.from('savings').insert([
            { amount: parseFloat(amount), contributor_email: user.email, description: category || null }
        ])
        if (!error) {
            setAmount('')
            setCategory('')
            fetchSavings()
        }
    }

    async function deductSavings(e) {
        e.preventDefault()
        const deductAmount = parseFloat(amount)
        if (deductAmount > totalSaved) {
            alert('Cannot deduct more than total savings!')
            return
        }
        const { error } = await supabase.from('savings').insert([
            { amount: -deductAmount, contributor_email: user.email, description: category || null }
        ])
        if (!error) {
            setAmount('')
            setCategory('')
            fetchSavings()
        }
    }

    async function handleLogin(e) {
        e.preventDefault()
        setLoginError('')
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (data.user) {
            setUser(data.user)
            await fetchProfile(data.user.id)
            setEmail('')
            setPassword('')
        }
        if (error) setLoginError(error.message)
    }

    async function updateDisplayName() {
        if (!editingName.trim()) return

        const { error } = await supabase
            .from('profiles')
            .update({ full_name: editingName, updated_at: new Date() })
            .eq('id', user.id)

        if (!error) {
            setProfile({ ...profile, full_name: editingName })
            setShowProfileEdit(false)
            setEditingName('')
        }
    }

    async function uploadAvatar(event) {
        try {
            setUploading(true)

            if (!event.target.files || event.target.files.length === 0) {
                setUploading(false)
                return
            }

            const file = event.target.files[0]
            const fileExt = file.name.split('.').pop()
            const fileName = `${user.id}-${Date.now()}.${fileExt}`
            const filePath = fileName

            console.log('Uploading file:', fileName)

            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, file, { upsert: true })

            if (uploadError) {
                console.error('Upload error:', uploadError)
                alert(`Upload failed: ${uploadError.message}`)
                setUploading(false)
                return
            }

            console.log('Upload successful:', uploadData)

            const { data } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath)

            const publicUrl = data.publicUrl
            console.log('Public URL:', publicUrl)

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl, updated_at: new Date() })
                .eq('id', user.id)

            if (updateError) {
                console.error('Profile update error:', updateError)
                alert(`Failed to update profile: ${updateError.message}`)
                setUploading(false)
                return
            }

            console.log('Profile updated successfully')
            setProfile({ ...profile, avatar_url: publicUrl })
            alert('Avatar uploaded successfully!')
        } catch (error) {
            console.error('Unexpected error:', error)
            alert(`Error uploading avatar: ${error.message || 'Unknown error'}`)
        } finally {
            setUploading(false)
        }
    }

    function getDisplayName(email, profileData) {
        if (profileData?.full_name) return profileData.full_name
        return email?.split('@')[0] || 'User'
    }

    function getProfileByEmail(email) {
        // Find profile by matching email in allProfiles
        // Since profiles are keyed by user ID, we need to find the matching one
        const profileEntry = Object.values(allProfiles).find(p => {
            // We'll need to match by checking if this profile belongs to this email
            // For now, use email prefix matching as fallback
            return p.full_name?.toLowerCase() === email.split('@')[0].toLowerCase()
        })
        return profileEntry || null
    }

    function getInitials(email) {
        const name = email.split('@')[0]
        return name.substring(0, 2).toUpperCase()
    }

    function getUserColor(email) {
        const colors = {
            'yermokurt': 'bg-blue-500',
            'caitlynfano': 'bg-pink-500'
        }
        const username = email.split('@')[0]
        return colors[username] || 'bg-gray-500'
    }

    function getMonthlyTotal() {
        const now = new Date()
        const currentMonth = now.getMonth()
        const currentYear = now.getFullYear()

        return savings
            .filter(s => {
                const date = new Date(s.created_at)
                return date.getMonth() === currentMonth && date.getFullYear() === currentYear
            })
            .reduce((acc, curr) => acc + curr.amount, 0)
    }

    function getChartData() {
        if (savings.length === 0) return []

        const sortedSavings = [...savings].sort((a, b) =>
            new Date(a.created_at) - new Date(b.created_at)
        )

        let cumulative = 0
        const chartData = sortedSavings.map(s => {
            cumulative += s.amount
            return {
                date: new Date(s.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                total: cumulative
            }
        })

        return chartData
    }

    function getCategoryData() {
        const categoryTotals = {}

        savings.forEach(s => {
            const cat = s.description || 'Uncategorized'
            if (!categoryTotals[cat]) {
                categoryTotals[cat] = 0
            }
            categoryTotals[cat] += s.amount
        })

        return Object.entries(categoryTotals).map(([category, total]) => ({
            category,
            total: Math.abs(total)
        }))
    }

    const totalSaved = savings.reduce((acc, curr) => acc + curr.amount, 0)
    const monthlyTotal = getMonthlyTotal()

    if (loading) return <p className="text-center mt-10">Loading...</p>

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-green-50 p-4">
                <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full">
                    <h1 className="text-3xl font-bold text-center mb-2 text-gray-800">💰 Savings Tracker</h1>
                    <p className="text-center text-gray-600 mb-6">Kurt and Caitlyn's Savings Tracker</p>

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder="your@email.com"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder="••••••••"
                                required
                            />
                        </div>

                        {loginError && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                                {loginError}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition duration-200"
                        >
                            Login
                        </button>
                    </form>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50 p-4">
            {/* Dashboard Header */}
            <div className="max-w-6xl mx-auto mb-4">
                <div className="bg-white rounded-lg shadow-lg p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        {profile?.avatar_url ? (
                            <img
                                src={profile.avatar_url}
                                alt="Avatar"
                                className="w-12 h-12 rounded-full object-cover flex-shrink-0"
                            />
                        ) : (
                            <div className={`${getUserColor(user.email)} text-white font-bold text-lg w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0`}>
                                {getInitials(user.email)}
                            </div>
                        )}
                        <div className="truncate">
                            <h1 className="text-xl font-bold text-gray-800 truncate">
                                Hi, {getDisplayName(user.email, profile)}
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                            onClick={() => {
                                setShowProfileEdit(true)
                                setEditingName(profile?.full_name || '')
                            }}
                            className="bg-blue-50 text-blue-600 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-100 transition duration-200 border border-blue-100 shadow-sm"
                        >
                            Profile
                        </button>
                        <button
                            onClick={() => supabase.auth.signOut().then(() => setUser(null))}
                            className="bg-red-50 text-red-600 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-100 transition duration-200 border border-red-100 shadow-sm"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </div>

            {/* Profile Edit Modal */}
            {showProfileEdit && (
                <div className="max-w-6xl mx-auto mb-4">
                    <div className="bg-white rounded-lg shadow-lg p-6">
                        <h2 className="text-lg font-bold mb-4">Edit Profile</h2>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Display Name</label>
                            <input
                                type="text"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                className="border border-gray-300 p-3 w-full rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder="Enter your display name"
                            />
                        </div>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Avatar Image</label>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={uploadAvatar}
                                disabled={uploading}
                                className="border border-gray-300 p-2 w-full rounded-lg"
                            />
                            {uploading && <p className="text-sm text-gray-500 mt-1">Uploading...</p>}
                        </div>

                        <div className="flex gap-2">
                            <button
                                onClick={updateDisplayName}
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition duration-200"
                            >
                                Save Changes
                            </button>
                            <button
                                onClick={() => {
                                    setShowProfileEdit(false)
                                    setEditingName('')
                                }}
                                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg font-medium transition duration-200"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-6xl mx-auto">
                <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
                    <header className="text-center mb-6">
                        <h2 className="text-gray-500 uppercase tracking-widest text-sm mb-2">Total Savings</h2>
                        <p className="text-5xl font-bold text-green-600">₱{totalSaved.toFixed(2)}</p>

                        <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <p className="text-xs text-blue-600 font-medium">This Month's Savings</p>
                            <p className="text-2xl font-bold text-blue-700">₱{monthlyTotal.toFixed(2)}</p>
                        </div>
                    </header>

                    <div className="mb-6">
                        <input
                            type="number"
                            step="0.01"
                            placeholder="Amount"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="border border-gray-300 p-3 w-full rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-3"
                        />

                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="border border-gray-300 p-3 w-full rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-3 text-gray-700"
                        >
                            <option value="">Select Category (Optional)</option>
                            <option value="Food Trip">🍔 Food Trip</option>
                            <option value="Emergency Fund">🚨 Emergency Fund</option>
                            <option value="Shopping">🛍️ Shopping</option>
                            <option value="Entertainment">🎬 Entertainment</option>
                            <option value="Travel">🚗 Travel</option>
                            <option value="Other">📌 Others</option>
                        </select>

                        <div className="flex gap-2">
                            <button
                                onClick={addSavings}
                                className="flex-1 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold transition duration-200"
                            >
                                + Add Funds
                            </button>
                            <button
                                onClick={deductSavings}
                                className="flex-1 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-bold transition duration-200"
                            >
                                - Deduct
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                    {/* Savings Tracker Chart */}
                    <div className="bg-white rounded-lg shadow-lg p-6">
                        <h2 className="font-bold text-lg border-b pb-3 mb-4">Savings Tracker</h2>
                        {savings.length === 0 ? (
                            <div className="flex items-center justify-center h-64 text-gray-400">
                                <p>No data to display yet</p>
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height={300}>
                                <LineChart data={getChartData()}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 12 }}
                                        stroke="#6b7280"
                                    />
                                    <YAxis
                                        tick={{ fontSize: 12 }}
                                        stroke="#6b7280"
                                        tickFormatter={(value) => `₱${value}`}
                                    />
                                    <Tooltip
                                        formatter={(value) => [`₱${value.toFixed(2)}`, 'Total Savings']}
                                        contentStyle={{
                                            backgroundColor: 'white',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '8px',
                                            padding: '8px 12px'
                                        }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="total"
                                        stroke="#10b981"
                                        strokeWidth={3}
                                        dot={{ fill: '#10b981', r: 4 }}
                                        activeDot={{ r: 6 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        )}
                    </div>

                    {/* Category Breakdown Chart */}
                    <div className="bg-white rounded-lg shadow-lg p-6">
                        <h2 className="font-bold text-lg border-b pb-3 mb-4">Category Breakdown</h2>
                        {savings.length === 0 ? (
                            <div className="flex items-center justify-center h-64 text-gray-400">
                                <p>No data to display yet</p>
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={getCategoryData()}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                    <XAxis
                                        dataKey="category"
                                        tick={{ fontSize: 11 }}
                                        stroke="#6b7280"
                                        angle={-15}
                                        textAnchor="end"
                                        height={80}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 12 }}
                                        stroke="#6b7280"
                                        tickFormatter={(value) => `₱${value}`}
                                    />
                                    <Tooltip
                                        formatter={(value) => [`₱${value.toFixed(2)}`, 'Amount']}
                                        contentStyle={{
                                            backgroundColor: 'white',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: '8px',
                                            padding: '8px 12px'
                                        }}
                                    />
                                    <Bar
                                        dataKey="total"
                                        fill="#3b82f6"
                                        radius={[8, 8, 0, 0]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                {/* Recent Transactions */}
                <div className="bg-white rounded-lg shadow-lg p-6">
                    <h2 className="font-bold text-lg border-b pb-3 mb-4">Recent Transactions (Last 5)</h2>
                    <div className="space-y-3">
                        {savings.length === 0 ? (
                            <p className="text-gray-400 text-center py-4">No transactions yet. Start saving!</p>
                        ) : (
                            savings.slice(0, 5).map((s) => (
                                <div key={s.id} className={`flex items-center gap-3 p-4 rounded-lg hover:opacity-90 transition duration-200 ${s.amount >= 0 ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                                    {(() => {
                                        const contributorProfile = s.contributor_email === user.email ? profile : Object.values(allProfiles).find(p => p.id !== user.id)
                                        return contributorProfile?.avatar_url ? (
                                            <img
                                                src={contributorProfile.avatar_url}
                                                alt="Avatar"
                                                className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                                            />
                                        ) : (
                                            <div className={`${getUserColor(s.contributor_email)} text-white font-bold text-sm w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0`}>
                                                {getInitials(s.contributor_email)}
                                            </div>
                                        )
                                    })()}

                                    <div className="flex-grow">
                                        <div className="flex items-center gap-2">
                                            <p className={`font-semibold text-lg ${s.amount >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                                                {s.amount >= 0 ? '+' : '-'} ₱{Math.abs(s.amount).toFixed(2)}
                                            </p>
                                            {s.description && (
                                                <span className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded-full">
                                                    {s.description}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-500">
                                            {(() => {
                                                const contributorProfile = s.contributor_email === user.email
                                                    ? profile
                                                    : Object.values(allProfiles).find(p => p.id !== user.id)
                                                return getDisplayName(s.contributor_email, contributorProfile)
                                            })()}
                                        </p>
                                    </div>

                                    <span className="text-xs text-gray-400 flex-shrink-0">{new Date(s.created_at).toLocaleDateString()}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div >
    )
}