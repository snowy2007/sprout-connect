import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  ActivityRecord,
  AppRoute,
  ChatMessage,
  CuratedRecipeRecord,
  DietaryPreference,
  FIELD_LIMITS,
  FeedbackEntry,
  FoodCategoryRecord,
  Household,
  HouseholdMember,
  HouseholdNotification,
  HouseholdRole,
  InventoryItem,
  InventoryLifecycleStatus,
  MeasurementUnit,
  RecipeSuggestion,
  ShoppingItem,
  UserPrivateInfo,
  UserProfile,
  WasteGuideRecord,
  computeExpiryStatus,
  estimateItemWeightKg,
  todayIsoDate,
} from '../types/sprout';
import {
  DEFAULT_CURATED_RECIPES,
  DEFAULT_FOOD_CATEGORIES,
  DEFAULT_WASTE_GUIDES,
  DEMO_HOUSEHOLD,
  DEMO_HOUSEHOLD_ID,
  DEMO_MEMBERS,
  SAMPLE_ACTIVITIES,
  SAMPLE_CHAT_MESSAGES,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_RECIPES,
  SAMPLE_SHOPPING,
  createSampleIndianInventory,
} from '../data/indianSeedData';

interface OnboardingDraft {
  displayName: string;
  householdSize: number;
  dietaryPreference: DietaryPreference;
  regionalCuisines: string[];
  preferredLanguage: string;
}

interface SproutContextValue {
  authReady: boolean;
  user: User | null;
  isDemo: boolean;
  isAdmin: boolean;
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  userProfile: UserProfile | null;
  userPrivate: UserPrivateInfo | null;
  household: Household | null;
  members: HouseholdMember[];
  myRole: HouseholdRole;
  inventory: InventoryItem[];
  shopping: ShoppingItem[];
  savedRecipes: RecipeSuggestion[];
  activities: ActivityRecord[];
  notifications: HouseholdNotification[];
  chatMessages: ChatMessage[];
  categories: FoodCategoryRecord[];
  curatedRecipes: CuratedRecipeRecord[];
  wasteGuides: WasteGuideRecord[];
  feedbackList: FeedbackEntry[];
  adminStats: { usersCount: number; householdsCount: number; feedbackCount: number } | null;
  loadingData: boolean;
  authError: string | null;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;
  signInWithGoogle: (draft?: Partial<OnboardingDraft>) => Promise<void>;
  signOutUser: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  resetDemoData: () => void;
  createHousehold: (input: {
    name: string;
    size: number;
    dietaryPreference: DietaryPreference;
    regionalCuisines: string[];
    preferredLanguage: string;
    seedIndianSample: boolean;
  }) => Promise<void>;
  joinHouseholdByCode: (inviteCode: string, dietaryNote?: string) => Promise<void>;
  updateHouseholdPreferences: (updates: Partial<Pick<Household, 'name' | 'size' | 'dietaryPreference' | 'regionalCuisines' | 'preferredLanguage'>>) => Promise<void>;
  regenerateInviteCode: () => Promise<string>;
  updateMemberRole: (memberId: string, role: HouseholdRole) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'householdId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'status'>) => Promise<void>;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>, activityNote?: string) => Promise<void>;
  consumeOrDisposeItem: (
    item: InventoryItem,
    action: Exclude<InventoryLifecycleStatus, 'active'>,
    quantityUsed: number,
    note: string
  ) => Promise<void>;
  deleteInventoryItem: (item: InventoryItem) => Promise<void>;
  seedSamplePantryIntoHousehold: () => Promise<void>;
  addShoppingItem: (item: Omit<ShoppingItem, 'id' | 'householdId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'purchased' | 'addedToInventory'>) => Promise<void>;
  updateShoppingItem: (id: string, updates: Partial<ShoppingItem>) => Promise<void>;
  deleteShoppingItem: (id: string) => Promise<void>;
  moveShoppingItemToInventory: (item: ShoppingItem, bestBeforeDate: string, useByDate: string, storageLocation: string) => Promise<void>;
  saveRecipe: (recipe: RecipeSuggestion, plannedDay?: string) => Promise<void>;
  updateRecipePlannedDay: (id: string, plannedDay: string) => Promise<void>;
  deleteSavedRecipe: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  generateExpiryReminders: () => Promise<number>;
  appendChatMessage: (role: 'user' | 'assistant', content: string) => Promise<void>;
  clearChatHistory: () => Promise<void>;
  updateUserProfileAndPrivacy: (
    profileUpdates: Partial<Pick<UserProfile, 'displayName' | 'householdSize' | 'dietaryPreference' | 'regionalCuisines' | 'preferredLanguage'>>,
    privateUpdates: Partial<Pick<UserPrivateInfo, 'expiryRemindersEnabled' | 'reminderLeadDays' | 'allowAiInventoryContext'>>
  ) => Promise<void>;
  submitFeedback: (payload: { category: FeedbackEntry['category']; subject: string; message: string }) => Promise<void>;
  adminUpsertCategory: (cat: Omit<FoodCategoryRecord, 'updatedAt'>) => Promise<void>;
  adminDeleteCategory: (id: string) => Promise<void>;
  adminUpsertCuratedRecipe: (rec: Omit<CuratedRecipeRecord, 'updatedAt'>) => Promise<void>;
  adminDeleteCuratedRecipe: (id: string) => Promise<void>;
  adminUpsertWasteGuide: (guide: Omit<WasteGuideRecord, 'updatedAt'>) => Promise<void>;
  adminDeleteWasteGuide: (id: string) => Promise<void>;
  adminUpdateFeedback: (id: string, status: FeedbackEntry['status'], adminNote: string) => Promise<void>;
  loadAdminOverview: () => Promise<void>;
}

const SproutContext = createContext<SproutContextValue | null>(null);

function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SPR-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const SproutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [isAdminFlag, setIsAdminFlag] = useState(false);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivateInfo | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<RecipeSuggestion[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [notifications, setNotifications] = useState<HouseholdNotification[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [categories, setCategories] = useState<FoodCategoryRecord[]>(DEFAULT_FOOD_CATEGORIES);
  const [curatedRecipes, setCuratedRecipes] = useState<CuratedRecipeRecord[]>(DEFAULT_CURATED_RECIPES);
  const [wasteGuides, setWasteGuides] = useState<WasteGuideRecord[]>(DEFAULT_WASTE_GUIDES);
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>([]);
  const [adminStats, setAdminStats] = useState<{ usersCount: number; householdsCount: number; feedbackCount: number } | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [pendingOnboardingDraft, setPendingOnboardingDraft] = useState<Partial<OnboardingDraft> | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const isAdmin = useMemo(() => {
    if (isDemo || !user) return false;
    return (
      (user.email === ADMIN_BOOTSTRAP_EMAIL && user.emailVerified) ||
      isAdminFlag
    );
  }, [isDemo, user, isAdminFlag]);

  const myRole: HouseholdRole = useMemo(() => {
    if (isDemo) return 'owner';
    if (!user) return 'viewer';
    const found = members.find((m) => m.uid === user.uid);
    if (found) return found.role;
    if (household?.ownerId === user.uid) return 'owner';
    return 'viewer';
  }, [isDemo, user, members, household]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setIsAdminFlag(false);
        if (!isDemo) {
          setUserProfile(null);
          setUserPrivate(null);
          setHousehold(null);
          setMembers([]);
          setInventory([]);
          setShopping([]);
          setSavedRecipes([]);
          setActivities([]);
          setNotifications([]);
          setChatMessages([]);
        }
        return;
      }

      setIsDemo(false);
      setLoadingData(true);
      try {
        // Check admin record
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        setIsAdminFlag(adminSnap.exists());

        // Ensure user profile + private info exist
        const userRef = doc(db, 'users', firebaseUser.uid);
        const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
        const [userSnap, privateSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);

        const draft = pendingOnboardingDraft;
        if (!userSnap.exists()) {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            displayName: (draft?.displayName || firebaseUser.displayName || 'Sprout Member').slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
            photoUrl: (firebaseUser.photoURL || '').slice(0, 500),
            activeHouseholdId: '',
            householdSize: draft?.householdSize ?? 4,
            dietaryPreference: draft?.dietaryPreference ?? 'Vegetarian',
            regionalCuisines: draft?.regionalCuisines?.length ? draft.regionalCuisines.slice(0, 12) : ['North Indian', 'South Indian'],
            preferredLanguage: (draft?.preferredLanguage || 'English').slice(0, 30),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          setUserProfile(newProfile);
        } else {
          setUserProfile(userSnap.data() as UserProfile);
        }

        if (!privateSnap.exists()) {
          const newPrivate: UserPrivateInfo = {
            uid: firebaseUser.uid,
            email: (firebaseUser.email || '').slice(0, 160),
            expiryRemindersEnabled: true,
            reminderLeadDays: 3,
            allowAiInventoryContext: true,
            updatedAt: serverTimestamp(),
          };
          await setDoc(privateRef, newPrivate);
          setUserPrivate(newPrivate);
        } else {
          setUserPrivate(privateSnap.data() as UserPrivateInfo);
        }

        setPendingOnboardingDraft(null);
      } catch (err) {
        console.error('Auth bootstrap error:', err);
        showToast('Could not finish loading user profile. Please refresh.', 'error');
      } finally {
        setLoadingData(false);
      }
    });
    return unsub;
  }, [isDemo, pendingOnboardingDraft, showToast]);

  // Listen to active user profile changes
  useEffect(() => {
    if (!authReady || !user || isDemo) return;
    const path = `users/${user.uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
    return unsub;
  }, [authReady, user, isDemo]);

  // Load shared published content (categories, curated recipes, waste guides) once on sign-in
  useEffect(() => {
    if (!authReady || !user || isDemo) return;
    async function fetchSharedContent() {
      try {
        const [catSnap, recSnap, guideSnap] = await Promise.all([
          getDocs(query(collection(db, 'foodCategories'), orderBy('sortOrder', 'asc'), limit(30))),
          getDocs(query(collection(db, 'curatedRecipes'), where('published', '==', true), limit(30))),
          getDocs(query(collection(db, 'wasteGuides'), where('published', '==', true), limit(30))),
        ]);
        if (!catSnap.empty) {
          setCategories(catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodCategoryRecord, 'id'>) })));
        }
        if (!recSnap.empty) {
          setCuratedRecipes(recSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CuratedRecipeRecord, 'id'>) })));
        }
        if (!guideSnap.empty) {
          setWasteGuides(guideSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WasteGuideRecord, 'id'>) })));
        }
      } catch (err) {
        console.warn('Shared content fetch fallback to defaults:', err);
      }
    }
    void fetchSharedContent();
  }, [authReady, user, isDemo]);

  const activeHouseholdId = userProfile?.activeHouseholdId || '';

  // Attach real-time household listeners when activeHouseholdId is set
  useEffect(() => {
    if (!authReady || !user || isDemo || !activeHouseholdId) {
      if (!isDemo) {
        setHousehold(null);
        setMembers([]);
        setInventory([]);
        setShopping([]);
        setSavedRecipes([]);
        setActivities([]);
        setNotifications([]);
        setChatMessages([]);
      }
      return;
    }

    const hid = activeHouseholdId;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'households', hid),
        (snap) => {
          if (snap.exists()) {
            setHousehold({ id: snap.id, ...(snap.data() as Omit<Household, 'id'>) });
          } else {
            setHousehold(null);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `households/${hid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'members'), limit(30)),
        (snap) => {
          setMembers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HouseholdMember, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/members`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'inventory'), orderBy('updatedAt', 'desc'), limit(150)),
        (snap) => {
          setInventory(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/inventory`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'shopping'), orderBy('updatedAt', 'desc'), limit(100)),
        (snap) => {
          setShopping(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShoppingItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/shopping`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'savedRecipes'), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setSavedRecipes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecipeSuggestion, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/savedRecipes`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'activities'), orderBy('createdAt', 'desc'), limit(80)),
        (snap) => {
          setActivities(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityRecord, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/activities`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'notifications'), orderBy('createdAt', 'desc'), limit(40)),
        (snap) => {
          setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HouseholdNotification, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/notifications`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', hid, 'chatMessages'), orderBy('createdAt', 'asc'), limit(60)),
        (snap) => {
          setChatMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${hid}/chatMessages`)
      )
    );

    return () => unsubs.forEach((u) => u());
  }, [authReady, user, isDemo, activeHouseholdId]);

  const signInWithGoogle = useCallback(async (draft?: Partial<OnboardingDraft>) => {
    setAuthError(null);
    if (draft) setPendingOnboardingDraft(draft);
    try {
      await signInWithPopup(auth, googleProvider);
      setRoute('dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      showToast(msg, 'error');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    if (isDemo) {
      setIsDemo(false);
      setHousehold(null);
      setInventory([]);
      setRoute('dashboard');
      return;
    }
    await signOut(auth);
    setRoute('dashboard');
    showToast('Signed out safely.', 'info');
  }, [isDemo, showToast]);

  const enterDemoMode = useCallback(() => {
    setIsDemo(true);
    setUserProfile({
      uid: 'demo-user-ananya',
      displayName: 'Ananya Sharma',
      photoUrl: '',
      activeHouseholdId: DEMO_HOUSEHOLD_ID,
      householdSize: 4,
      dietaryPreference: 'Vegetarian',
      regionalCuisines: ['North Indian', 'South Indian', 'Karnataka'],
      preferredLanguage: 'English',
      createdAt: todayIsoDate(),
      updatedAt: todayIsoDate(),
    });
    setUserPrivate({
      uid: 'demo-user-ananya',
      email: 'demo.sharma@example.com',
      expiryRemindersEnabled: true,
      reminderLeadDays: 3,
      allowAiInventoryContext: true,
      updatedAt: todayIsoDate(),
    });
    setHousehold(DEMO_HOUSEHOLD);
    setMembers(DEMO_MEMBERS);
    setInventory(createSampleIndianInventory(DEMO_HOUSEHOLD_ID, 'demo-user-ananya'));
    setShopping(SAMPLE_SHOPPING);
    setSavedRecipes(SAMPLE_RECIPES);
    setActivities(SAMPLE_ACTIVITIES);
    setNotifications(SAMPLE_NOTIFICATIONS);
    setChatMessages(SAMPLE_CHAT_MESSAGES);
    setCategories(DEFAULT_FOOD_CATEGORIES);
    setWasteGuides(DEFAULT_WASTE_GUIDES);
    setCuratedRecipes(DEFAULT_CURATED_RECIPES);
    setRoute('dashboard');
    showToast('Demo Mode active — exploring Sharma Family Kitchen sample data.', 'info');
  }, [showToast]);

  const exitDemoMode = useCallback(() => {
    setIsDemo(false);
    setUserProfile(null);
    setUserPrivate(null);
    setHousehold(null);
    setMembers([]);
    setInventory([]);
    setShopping([]);
    setSavedRecipes([]);
    setActivities([]);
    setNotifications([]);
    setChatMessages([]);
    setRoute('dashboard');
  }, []);

  const resetDemoData = useCallback(() => {
    if (!isDemo) return;
    enterDemoMode();
    showToast('Demo household data reset to initial sample state.', 'success');
  }, [isDemo, enterDemoMode, showToast]);

  const createHousehold = useCallback(
    async (input: {
      name: string;
      size: number;
      dietaryPreference: DietaryPreference;
      regionalCuisines: string[];
      preferredLanguage: string;
      seedIndianSample: boolean;
    }) => {
      if (!user) return;
      const hid = makeId('hh');
      const code = makeInviteCode();
      const batch = writeBatch(db);

      const hhRef = doc(db, 'households', hid);
      const memberRef = doc(db, 'households', hid, 'members', user.uid);
      const inviteRef = doc(db, 'householdInvites', code);
      const userRef = doc(db, 'users', user.uid);

      const cleanName = input.name.trim().slice(0, FIELD_LIMITS.HOUSEHOLD_NAME_MAX) || 'My Kitchen';
      const cleanCuisines = input.regionalCuisines.slice(0, 12);
      const cleanLang = input.preferredLanguage.slice(0, 30) || 'English';

      batch.set(hhRef, {
        name: cleanName,
        ownerId: user.uid,
        size: Math.min(30, Math.max(1, Math.round(input.size))),
        dietaryPreference: input.dietaryPreference,
        regionalCuisines: cleanCuisines,
        preferredLanguage: cleanLang,
        inviteCode: code,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(memberRef, {
        uid: user.uid,
        displayName: (userProfile?.displayName || user.displayName || 'Owner').slice(0, 80),
        role: 'owner',
        dietaryNote: '',
        inviteCodeUsed: '',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(inviteRef, {
        householdId: hid,
        householdName: cleanName,
        role: 'editor',
        createdBy: user.uid,
        status: 'active',
        createdAt: serverTimestamp(),
      });

      batch.update(userRef, {
        activeHouseholdId: hid,
        householdSize: Math.min(30, Math.max(1, Math.round(input.size))),
        dietaryPreference: input.dietaryPreference,
        regionalCuisines: cleanCuisines,
        preferredLanguage: cleanLang,
        updatedAt: serverTimestamp(),
      });

      if (input.seedIndianSample) {
        const samples = createSampleIndianInventory(hid, user.uid).slice(0, 10);
        for (const s of samples) {
          const itemRef = doc(db, 'households', hid, 'inventory', s.id);
          batch.set(itemRef, {
            householdId: hid,
            name: s.name,
            category: s.category,
            quantity: s.quantity,
            weight: s.weight,
            unit: s.unit,
            purchaseDate: s.purchaseDate,
            bestBeforeDate: s.bestBeforeDate,
            useByDate: s.useByDate,
            condition: s.condition,
            storageLocation: s.storageLocation,
            priceInr: s.priceInr,
            notes: s.notes,
            status: 'active',
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
        showToast(`Created household "${cleanName}"!`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `households/${hid}`);
      }
    },
    [user, userProfile, showToast]
  );

  const joinHouseholdByCode = useCallback(
    async (inviteCode: string, dietaryNote = '') => {
      if (!user) return;
      const code = inviteCode.trim().toUpperCase();
      if (!FIELD_LIMITS.ID_PATTERN.test(code) || code.length < 6) {
        throw new Error('Please enter a valid invite code (e.g. SPR-ABC123).');
      }

      const inviteSnap = await getDoc(doc(db, 'householdInvites', code));
      if (!inviteSnap.exists()) {
        throw new Error('Invite code not found. Double-check with your family owner.');
      }
      const invite = inviteSnap.data() as { householdId: string; householdName: string; role: 'editor' | 'viewer'; status: string };
      if (invite.status !== 'active') {
        throw new Error('This invite code has been revoked.');
      }

      const batch = writeBatch(db);
      batch.set(doc(db, 'households', invite.householdId, 'members', user.uid), {
        uid: user.uid,
        displayName: (userProfile?.displayName || user.displayName || 'Family Member').slice(0, 80),
        role: invite.role,
        dietaryNote: dietaryNote.slice(0, 120),
        inviteCodeUsed: code,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', user.uid), {
        activeHouseholdId: invite.householdId,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        showToast(`Joined "${invite.householdName}" as ${invite.role}!`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `households/${invite.householdId}/members/${user.uid}`);
      }
    },
    [user, userProfile, showToast]
  );

  const updateHouseholdPreferences = useCallback(
    async (updates: Partial<Pick<Household, 'name' | 'size' | 'dietaryPreference' | 'regionalCuisines' | 'preferredLanguage'>>) => {
      if (!household) return;
      if (isDemo) {
        setHousehold((prev) => (prev ? { ...prev, ...updates } : prev));
        showToast('Updated demo household preferences.', 'success');
        return;
      }
      try {
        await updateDoc(doc(db, 'households', household.id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
        showToast('Household preferences updated.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}`);
      }
    },
    [household, isDemo, showToast]
  );

  const regenerateInviteCode = useCallback(async (): Promise<string> => {
    if (!household) return '';
    const newCode = makeInviteCode();
    if (isDemo) {
      setHousehold((prev) => (prev ? { ...prev, inviteCode: newCode } : prev));
      showToast('Demo invite code refreshed.', 'success');
      return newCode;
    }
    if (!user) return '';
    const batch = writeBatch(db);
    if (household.inviteCode) {
      batch.update(doc(db, 'householdInvites', household.inviteCode), { status: 'revoked' });
    }
    batch.set(doc(db, 'householdInvites', newCode), {
      householdId: household.id,
      householdName: household.name,
      role: 'editor',
      createdBy: user.uid,
      status: 'active',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'households', household.id), {
      inviteCode: newCode,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast('New family invite code generated.', 'success');
      return newCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `householdInvites/${newCode}`);
    }
  }, [household, isDemo, user, showToast]);

  const updateMemberRole = useCallback(
    async (memberId: string, role: HouseholdRole) => {
      if (!household) return;
      if (isDemo) {
        setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
        showToast('Updated member role in Demo Mode.', 'success');
        return;
      }
      try {
        await updateDoc(doc(db, 'households', household.id, 'members', memberId), {
          role,
          updatedAt: serverTimestamp(),
        });
        showToast('Member permissions updated.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}/members/${memberId}`);
      }
    },
    [household, isDemo, showToast]
  );

  const removeMember = useCallback(
    async (memberId: string) => {
      if (!household) return;
      if (isDemo) {
        setMembers((prev) => prev.filter((m) => m.id !== memberId));
        showToast('Member removed from Demo Mode.', 'info');
        return;
      }
      try {
        await deleteDoc(doc(db, 'households', household.id, 'members', memberId));
        showToast('Member removed from household.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `households/${household.id}/members/${memberId}`);
      }
    },
    [household, isDemo, showToast]
  );

  const addInventoryItem = useCallback(
    async (item: Omit<InventoryItem, 'id' | 'householdId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'status'>) => {
      if (!household) return;
      const newId = makeId('inv');
      const actorUid = user?.uid || 'demo-user-ananya';
      const actorName = userProfile?.displayName || 'Family Member';
      const cleanName = item.name.trim().slice(0, FIELD_LIMITS.NAME_MAX);

      if (isDemo) {
        const now = new Date().toISOString();
        const created: InventoryItem = {
          ...item,
          name: cleanName,
          id: newId,
          householdId: household.id,
          status: 'active',
          createdBy: actorUid,
          createdAt: now,
          updatedAt: now,
        };
        setInventory((prev) => [created, ...prev]);
        setActivities((prev) => [
          {
            id: makeId('act'),
            householdId: household.id,
            itemId: newId,
            itemName: cleanName,
            action: 'added',
            quantityDelta: item.quantity,
            unit: item.unit,
            estimatedWeightKg: estimateItemWeightKg(item.quantity, item.weight, item.unit),
            estimatedSavedInr: 0,
            actorUid,
            actorName,
            note: `Added to ${item.storageLocation}`,
            createdAt: now,
          },
          ...prev,
        ]);
        showToast(`Added "${cleanName}" to inventory.`, 'success');
        return;
      }

      if (!user) return;
      const batch = writeBatch(db);
      batch.set(doc(db, 'households', household.id, 'inventory', newId), {
        householdId: household.id,
        name: cleanName,
        category: item.category.slice(0, 50),
        quantity: Number(item.quantity) || 1,
        weight: Number(item.weight) || 0,
        unit: item.unit,
        purchaseDate: item.purchaseDate.slice(0, 20),
        bestBeforeDate: item.bestBeforeDate.slice(0, 20),
        useByDate: item.useByDate.slice(0, 20),
        condition: item.condition,
        storageLocation: item.storageLocation.slice(0, 50),
        priceInr: Math.max(0, Number(item.priceInr) || 0),
        notes: item.notes.slice(0, FIELD_LIMITS.NOTES_MAX),
        status: 'active',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'households', household.id, 'activities', makeId('act')), {
        householdId: household.id,
        itemId: newId,
        itemName: cleanName,
        action: 'added',
        quantityDelta: Number(item.quantity) || 1,
        unit: item.unit,
        estimatedWeightKg: estimateItemWeightKg(Number(item.quantity) || 1, Number(item.weight) || 0, item.unit),
        estimatedSavedInr: 0,
        actorUid: user.uid,
        actorName: actorName.slice(0, 80),
        note: `Added to ${item.storageLocation}`.slice(0, 250),
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        showToast(`Added "${cleanName}" to inventory.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${household.id}/inventory/${newId}`);
      }
    },
    [household, user, userProfile, isDemo, showToast]
  );

  const updateInventoryItem = useCallback(
    async (id: string, updates: Partial<InventoryItem>, activityNote?: string) => {
      if (!household) return;
      if (isDemo) {
        const now = new Date().toISOString();
        setInventory((prev) => prev.map((it) => (it.id === id ? { ...it, ...updates, updatedAt: now } : it)));
        if (activityNote) {
          const target = inventory.find((it) => it.id === id);
          setActivities((prev) => [
            {
              id: makeId('act'),
              householdId: household.id,
              itemId: id,
              itemName: updates.name || target?.name || 'Item',
              action: 'updated',
              quantityDelta: 0,
              unit: updates.unit || target?.unit || 'pieces',
              estimatedWeightKg: 0,
              estimatedSavedInr: 0,
              actorUid: 'demo-user-ananya',
              actorName: userProfile?.displayName || 'Ananya Sharma',
              note: activityNote,
              createdAt: now,
            },
            ...prev,
          ]);
        }
        showToast('Inventory item updated.', 'success');
        return;
      }

      try {
        const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
        const keys: Array<keyof InventoryItem> = [
          'name', 'category', 'quantity', 'weight', 'unit', 'purchaseDate',
          'bestBeforeDate', 'useByDate', 'condition', 'storageLocation', 'priceInr', 'notes', 'status',
        ];
        for (const k of keys) {
          if (k in updates && updates[k] !== undefined) {
            allowed[k] = updates[k];
          }
        }
        await updateDoc(doc(db, 'households', household.id, 'inventory', id), allowed);
        showToast('Inventory item updated.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}/inventory/${id}`);
      }
    },
    [household, isDemo, inventory, userProfile, showToast]
  );

  const consumeOrDisposeItem = useCallback(
    async (
      item: InventoryItem,
      action: Exclude<InventoryLifecycleStatus, 'active'>,
      quantityUsed: number,
      note: string
    ) => {
      if (!household) return;
      const used = Math.min(item.quantity, Math.max(0.01, quantityUsed));
      const remaining = Number(Math.max(0, item.quantity - used).toFixed(2));
      const nextStatus: InventoryLifecycleStatus = remaining <= 0 ? action : 'active';
      const fraction = item.quantity > 0 ? used / item.quantity : 1;
      const weightSavedKg = Number((estimateItemWeightKg(item.quantity, item.weight, item.unit) * fraction).toFixed(2));
      const moneySavedInr =
        action === 'consumed' || action === 'donated'
          ? Math.round((item.priceInr || 0) * fraction)
          : 0;

      const actorUid = user?.uid || 'demo-user-ananya';
      const actorName = (userProfile?.displayName || 'Family Member').slice(0, 80);

      if (isDemo) {
        const now = new Date().toISOString();
        setInventory((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, quantity: remaining, status: nextStatus, updatedAt: now }
              : it
          )
        );
        setActivities((prev) => [
          {
            id: makeId('act'),
            householdId: household.id,
            itemId: item.id,
            itemName: item.name,
            action,
            quantityDelta: used,
            unit: item.unit,
            estimatedWeightKg: weightSavedKg,
            estimatedSavedInr: moneySavedInr,
            actorUid,
            actorName,
            note: note || `Marked ${action}`,
            createdAt: now,
          },
          ...prev,
        ]);
        showToast(`${item.name} marked as ${action}.`, 'success');
        return;
      }

      if (!user) return;
      const batch = writeBatch(db);
      batch.update(doc(db, 'households', household.id, 'inventory', item.id), {
        quantity: remaining,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'households', household.id, 'activities', makeId('act')), {
        householdId: household.id,
        itemId: item.id,
        itemName: item.name.slice(0, 100),
        action,
        quantityDelta: used,
        unit: item.unit,
        estimatedWeightKg: weightSavedKg,
        estimatedSavedInr: moneySavedInr,
        actorUid: user.uid,
        actorName,
        note: (note || `Marked ${action}`).slice(0, 250),
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        showToast(`${item.name} recorded as ${action}.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}/inventory/${item.id}`);
      }
    },
    [household, user, userProfile, isDemo, showToast]
  );

  const deleteInventoryItem = useCallback(
    async (item: InventoryItem) => {
      if (!household) return;
      if (isDemo) {
        setInventory((prev) => prev.filter((it) => it.id !== item.id));
        showToast(`Deleted "${item.name}".`, 'info');
        return;
      }
      try {
        await deleteDoc(doc(db, 'households', household.id, 'inventory', item.id));
        showToast(`Removed "${item.name}" from inventory.`, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `households/${household.id}/inventory/${item.id}`);
      }
    },
    [household, isDemo, showToast]
  );

  const seedSamplePantryIntoHousehold = useCallback(async () => {
    if (!household) return;
    if (isDemo) {
      resetDemoData();
      return;
    }
    if (!user) return;
    const samples = createSampleIndianInventory(household.id, user.uid).slice(0, 10);
    const batch = writeBatch(db);
    for (const s of samples) {
      const id = makeId('inv');
      batch.set(doc(db, 'households', household.id, 'inventory', id), {
        householdId: household.id,
        name: s.name,
        category: s.category,
        quantity: s.quantity,
        weight: s.weight,
        unit: s.unit,
        purchaseDate: s.purchaseDate,
        bestBeforeDate: s.bestBeforeDate,
        useByDate: s.useByDate,
        condition: s.condition,
        storageLocation: s.storageLocation,
        priceInr: s.priceInr,
        notes: s.notes,
        status: 'active',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast('Added 10 common Indian kitchen staples to your pantry!', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `households/${household.id}/inventory`);
    }
  }, [household, isDemo, user, resetDemoData, showToast]);

  const addShoppingItem = useCallback(
    async (item: Omit<ShoppingItem, 'id' | 'householdId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'purchased' | 'addedToInventory'>) => {
      if (!household) return;
      const newId = makeId('shop');
      const cleanName = item.name.trim().slice(0, FIELD_LIMITS.NAME_MAX);

      if (isDemo) {
        const now = new Date().toISOString();
        setShopping((prev) => [
          {
            ...item,
            name: cleanName,
            id: newId,
            householdId: household.id,
            purchased: false,
            addedToInventory: false,
            createdBy: 'demo-user-ananya',
            createdAt: now,
            updatedAt: now,
          },
          ...prev,
        ]);
        showToast(`Added "${cleanName}" to shopping list.`, 'success');
        return;
      }

      if (!user) return;
      try {
        await setDoc(doc(db, 'households', household.id, 'shopping', newId), {
          householdId: household.id,
          name: cleanName,
          category: item.category.slice(0, 50),
          quantity: Math.max(0.1, Number(item.quantity) || 1),
          unit: item.unit,
          purchased: false,
          addedToInventory: false,
          estimatedPriceInr: Math.max(0, Number(item.estimatedPriceInr) || 0),
          notes: (item.notes || '').slice(0, 240),
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Added "${cleanName}" to shopping list.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${household.id}/shopping/${newId}`);
      }
    },
    [household, isDemo, user, showToast]
  );

  const updateShoppingItem = useCallback(
    async (id: string, updates: Partial<ShoppingItem>) => {
      if (!household) return;
      if (isDemo) {
        setShopping((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s)));
        return;
      }
      try {
        const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
        const keys: Array<keyof ShoppingItem> = ['name', 'category', 'quantity', 'unit', 'purchased', 'addedToInventory', 'estimatedPriceInr', 'notes'];
        for (const k of keys) {
          if (k in updates && updates[k] !== undefined) allowed[k] = updates[k];
        }
        await updateDoc(doc(db, 'households', household.id, 'shopping', id), allowed);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}/shopping/${id}`);
      }
    },
    [household, isDemo]
  );

  const deleteShoppingItem = useCallback(
    async (id: string) => {
      if (!household) return;
      if (isDemo) {
        setShopping((prev) => prev.filter((s) => s.id !== id));
        showToast('Removed item from shopping list.', 'info');
        return;
      }
      try {
        await deleteDoc(doc(db, 'households', household.id, 'shopping', id));
        showToast('Removed item from shopping list.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `households/${household.id}/shopping/${id}`);
      }
    },
    [household, isDemo, showToast]
  );

  const moveShoppingItemToInventory = useCallback(
    async (item: ShoppingItem, bestBeforeDate: string, useByDate: string, storageLocation: string) => {
      await addInventoryItem({
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        weight: item.unit === 'kg' || item.unit === 'litre' ? item.quantity : item.unit === 'g' || item.unit === 'ml' ? item.quantity : 0,
        unit: item.unit as MeasurementUnit,
        purchaseDate: todayIsoDate(),
        bestBeforeDate,
        useByDate,
        condition: 'Fresh',
        storageLocation,
        priceInr: item.estimatedPriceInr,
        notes: item.notes || 'Moved from shopping list',
      });
      await updateShoppingItem(item.id, { purchased: true, addedToInventory: true });
    },
    [addInventoryItem, updateShoppingItem]
  );

  const saveRecipe = useCallback(
    async (recipe: RecipeSuggestion, plannedDay = '') => {
      if (!household) return;
      const newId = makeId('rec');
      if (isDemo) {
        setSavedRecipes((prev) => [{ ...recipe, id: newId, plannedDay }, ...prev]);
        showToast(`Saved "${recipe.title}" to favorites.`, 'success');
        return;
      }
      if (!user) return;
      try {
        await setDoc(doc(db, 'households', household.id, 'savedRecipes', newId), {
          householdId: household.id,
          title: recipe.title.slice(0, 140),
          cuisine: recipe.cuisine.slice(0, 60),
          mealType: recipe.mealType.slice(0, 40),
          dietType: (['Vegetarian', 'Eggetarian', 'Non-Vegetarian', 'Vegan'].includes(recipe.dietType) ? recipe.dietType : 'Vegetarian'),
          prepTimeMinutes: Math.min(600, Math.max(1, Math.round(recipe.prepTimeMinutes || 25))),
          difficulty: (['Easy', 'Medium', 'Hard'].includes(recipe.difficulty) ? recipe.difficulty : 'Easy'),
          ingredients: recipe.ingredients.slice(0, 30).map((s) => s.slice(0, 140)),
          steps: recipe.steps.slice(0, 30).map((s) => s.slice(0, 500)),
          substitutions: (recipe.substitutions || []).slice(0, 15).map((s) => s.slice(0, 200)),
          missingIngredients: (recipe.missingIngredients || []).slice(0, 20).map((s) => s.slice(0, 120)),
          plannedDay: plannedDay.slice(0, 40),
          safetyNote: (recipe.safetyNote || '').slice(0, 300),
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Saved "${recipe.title}"!`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${household.id}/savedRecipes/${newId}`);
      }
    },
    [household, isDemo, user, showToast]
  );

  const updateRecipePlannedDay = useCallback(
    async (id: string, plannedDay: string) => {
      if (!household) return;
      if (isDemo) {
        setSavedRecipes((prev) => prev.map((r) => (r.id === id ? { ...r, plannedDay } : r)));
        showToast(plannedDay ? `Planned for ${plannedDay}.` : 'Removed from meal plan.', 'success');
        return;
      }
      try {
        await updateDoc(doc(db, 'households', household.id, 'savedRecipes', id), {
          plannedDay: plannedDay.slice(0, 40),
          updatedAt: serverTimestamp(),
        });
        showToast(plannedDay ? `Planned for ${plannedDay}.` : 'Meal plan updated.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}/savedRecipes/${id}`);
      }
    },
    [household, isDemo, showToast]
  );

  const deleteSavedRecipe = useCallback(
    async (id: string) => {
      if (!household) return;
      if (isDemo) {
        setSavedRecipes((prev) => prev.filter((r) => r.id !== id));
        showToast('Removed saved recipe.', 'info');
        return;
      }
      try {
        await deleteDoc(doc(db, 'households', household.id, 'savedRecipes', id));
        showToast('Removed saved recipe.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `households/${household.id}/savedRecipes/${id}`);
      }
    },
    [household, isDemo, showToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!household) return;
      if (isDemo) {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        return;
      }
      try {
        await updateDoc(doc(db, 'households', household.id, 'notifications', id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}/notifications/${id}`);
      }
    },
    [household, isDemo]
  );

  const generateExpiryReminders = useCallback(async (): Promise<number> => {
    if (!household) return 0;
    const activeItems = inventory.filter((i) => i.status === 'active');
    const existingItemIds = new Set(notifications.filter((n) => !n.read).map((n) => n.itemId));
    const urgentOnes = activeItems.filter((item) => {
      const { status } = computeExpiryStatus(item);
      return status !== 'Fresh' && !existingItemIds.has(item.id);
    });

    if (urgentOnes.length === 0) return 0;

    if (isDemo) {
      const now = new Date().toISOString();
      const created: HouseholdNotification[] = urgentOnes.slice(0, 5).map((item) => {
        const info = computeExpiryStatus(item);
        return {
          id: makeId('notif'),
          householdId: household.id,
          title: `${item.name}: ${info.status}`,
          message:
            info.status === 'Past use-by/expiry date'
              ? 'Past safety date — do not consume; dispose safely.'
              : 'Plan a meal or inspect label guidance soon.',
          severity: info.status === 'Past use-by/expiry date' ? 'urgent' : 'warning',
          itemId: item.id,
          read: false,
          createdBy: 'demo-user-ananya',
          createdAt: now,
          updatedAt: now,
        };
      });
      setNotifications((prev) => [...created, ...prev]);
      return created.length;
    }

    if (!user) return 0;
    const batch = writeBatch(db);
    const slice = urgentOnes.slice(0, 5);
    for (const item of slice) {
      const info = computeExpiryStatus(item);
      const id = makeId('notif');
      batch.set(doc(db, 'households', household.id, 'notifications', id), {
        householdId: household.id,
        title: `${item.name}: ${info.status}`.slice(0, 120),
        message: (
          info.status === 'Past use-by/expiry date'
            ? 'Past safety date — do not consume; dispose safely in wet waste.'
            : 'Inspect label/condition and prioritize in your next meal.'
        ).slice(0, 350),
        severity: info.status === 'Past use-by/expiry date' ? 'urgent' : 'warning',
        itemId: item.id,
        read: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      return slice.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `households/${household.id}/notifications`);
    }
  }, [household, inventory, notifications, isDemo, user]);

  const appendChatMessage = useCallback(
    async (role: 'user' | 'assistant', content: string) => {
      if (!household) return;
      const newId = makeId('msg');
      const cleanContent = content.slice(0, FIELD_LIMITS.CHAT_MAX);
      if (isDemo) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: newId,
            householdId: household.id,
            role,
            content: cleanContent,
            authorUid: 'demo-user-ananya',
            createdAt: new Date().toISOString(),
          },
        ]);
        return;
      }
      if (!user) return;
      try {
        await setDoc(doc(db, 'households', household.id, 'chatMessages', newId), {
          householdId: household.id,
          role,
          content: cleanContent,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${household.id}/chatMessages/${newId}`);
      }
    },
    [household, isDemo, user]
  );

  const clearChatHistory = useCallback(async () => {
    if (!household) return;
    if (isDemo) {
      setChatMessages([]);
      showToast('Chat conversation cleared.', 'info');
      return;
    }
    if (!user) return;
    try {
      const batch = writeBatch(db);
      for (const msg of chatMessages.slice(0, 60)) {
        batch.delete(doc(db, 'households', household.id, 'chatMessages', msg.id));
      }
      await batch.commit();
      showToast('Chat conversation cleared.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${household.id}/chatMessages`);
    }
  }, [household, isDemo, user, chatMessages, showToast]);

  const updateUserProfileAndPrivacy = useCallback(
    async (
      profileUpdates: Partial<Pick<UserProfile, 'displayName' | 'householdSize' | 'dietaryPreference' | 'regionalCuisines' | 'preferredLanguage'>>,
      privateUpdates: Partial<Pick<UserPrivateInfo, 'expiryRemindersEnabled' | 'reminderLeadDays' | 'allowAiInventoryContext'>>
    ) => {
      if (isDemo) {
        setUserProfile((prev) => (prev ? { ...prev, ...profileUpdates } : prev));
        setUserPrivate((prev) => (prev ? { ...prev, ...privateUpdates } : prev));
        showToast('Demo profile & privacy preferences updated.', 'success');
        return;
      }
      if (!user) return;
      const batch = writeBatch(db);
      if (Object.keys(profileUpdates).length > 0) {
        batch.update(doc(db, 'users', user.uid), {
          ...profileUpdates,
          updatedAt: serverTimestamp(),
        });
      }
      if (Object.keys(privateUpdates).length > 0) {
        batch.update(doc(db, 'users', user.uid, 'private', 'info'), {
          ...privateUpdates,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        setUserPrivate((prev) => (prev ? { ...prev, ...privateUpdates } : prev));
        showToast('Profile and privacy settings saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [isDemo, user, showToast]
  );

  const submitFeedback = useCallback(
    async (payload: { category: FeedbackEntry['category']; subject: string; message: string }) => {
      if (isDemo) {
        setFeedbackList((prev) => [
          {
            id: makeId('fb'),
            userId: 'demo-user-ananya',
            userName: 'Ananya Sharma',
            category: payload.category,
            subject: payload.subject,
            message: payload.message,
            status: 'open',
            adminNote: '',
            createdAt: todayIsoDate(),
            updatedAt: todayIsoDate(),
          },
          ...prev,
        ]);
        showToast('Feedback recorded in Demo Mode.', 'success');
        return;
      }
      if (!user) return;
      const id = makeId('fb');
      try {
        await setDoc(doc(db, 'feedback', id), {
          userId: user.uid,
          userName: (userProfile?.displayName || user.displayName || 'User').slice(0, 80),
          category: payload.category,
          subject: payload.subject.trim().slice(0, FIELD_LIMITS.FEEDBACK_SUBJECT_MAX),
          message: payload.message.trim().slice(0, FIELD_LIMITS.FEEDBACK_MSG_MAX),
          status: 'open',
          adminNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Thank you! Your feedback has been submitted.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `feedback/${id}`);
      }
    },
    [isDemo, user, userProfile, showToast]
  );

  const loadAdminOverview = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [uSnap, hSnap, fSnap, cSnap, rSnap, wSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'households'), limit(100))),
        getDocs(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(50))),
        getDocs(query(collection(db, 'foodCategories'), orderBy('sortOrder', 'asc'), limit(40))),
        getDocs(query(collection(db, 'curatedRecipes'), limit(40))),
        getDocs(query(collection(db, 'wasteGuides'), limit(40))),
      ]);
      setAdminStats({
        usersCount: uSnap.size,
        householdsCount: hSnap.size,
        feedbackCount: fSnap.size,
      });
      setFeedbackList(fSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackEntry, 'id'>) })));
      if (!cSnap.empty) setCategories(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodCategoryRecord, 'id'>) })));
      if (!rSnap.empty) setCuratedRecipes(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CuratedRecipeRecord, 'id'>) })));
      if (!wSnap.empty) setWasteGuides(wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WasteGuideRecord, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin-overview');
    }
  }, [isAdmin]);

  const adminUpsertCategory = useCallback(
    async (cat: Omit<FoodCategoryRecord, 'updatedAt'>) => {
      if (!isAdmin) return;
      try {
        await setDoc(doc(db, 'foodCategories', cat.id), {
          name: cat.name.slice(0, 60),
          defaultStorage: cat.defaultStorage.slice(0, 40),
          typicalShelfLifeDays: Math.max(1, Math.round(cat.typicalShelfLifeDays)),
          safetyNote: cat.safetyNote.slice(0, 300),
          sortOrder: Math.max(0, Math.round(cat.sortOrder)),
          updatedAt: serverTimestamp(),
        });
        await loadAdminOverview();
        showToast(`Saved category "${cat.name}".`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `foodCategories/${cat.id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const adminDeleteCategory = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'foodCategories', id));
        await loadAdminOverview();
        showToast('Deleted food category.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `foodCategories/${id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const adminUpsertCuratedRecipe = useCallback(
    async (rec: Omit<CuratedRecipeRecord, 'updatedAt'>) => {
      if (!isAdmin) return;
      try {
        await setDoc(doc(db, 'curatedRecipes', rec.id), {
          title: rec.title.slice(0, 140),
          cuisine: rec.cuisine.slice(0, 60),
          mealType: rec.mealType.slice(0, 40),
          dietType: rec.dietType,
          prepTimeMinutes: Math.max(1, Math.round(rec.prepTimeMinutes)),
          difficulty: rec.difficulty,
          ingredients: rec.ingredients.slice(0, 30),
          steps: rec.steps.slice(0, 30),
          published: rec.published,
          updatedAt: serverTimestamp(),
        });
        await loadAdminOverview();
        showToast(`Saved curated recipe "${rec.title}".`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `curatedRecipes/${rec.id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const adminDeleteCuratedRecipe = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'curatedRecipes', id));
        await loadAdminOverview();
        showToast('Deleted curated recipe.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `curatedRecipes/${id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const adminUpsertWasteGuide = useCallback(
    async (guide: Omit<WasteGuideRecord, 'updatedAt'>) => {
      if (!isAdmin) return;
      try {
        await setDoc(doc(db, 'wasteGuides', guide.id), {
          section: guide.section,
          title: guide.title.slice(0, 120),
          summary: guide.summary.slice(0, 400),
          steps: guide.steps.slice(0, 15),
          safetyWarning: guide.safetyWarning.slice(0, 300),
          published: guide.published,
          updatedAt: serverTimestamp(),
        });
        await loadAdminOverview();
        showToast(`Saved waste guide "${guide.title}".`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wasteGuides/${guide.id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const adminDeleteWasteGuide = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'wasteGuides', id));
        await loadAdminOverview();
        showToast('Deleted waste guide.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `wasteGuides/${id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const adminUpdateFeedback = useCallback(
    async (id: string, status: FeedbackEntry['status'], adminNote: string) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'feedback', id), {
          status,
          adminNote: adminNote.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
        await loadAdminOverview();
        showToast('Feedback ticket updated.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `feedback/${id}`);
      }
    },
    [isAdmin, loadAdminOverview, showToast]
  );

  const value: SproutContextValue = {
    authReady,
    user,
    isDemo,
    isAdmin,
    route,
    setRoute,
    userProfile,
    userPrivate,
    household,
    members,
    myRole,
    inventory,
    shopping,
    savedRecipes,
    activities,
    notifications,
    chatMessages,
    categories,
    curatedRecipes,
    wasteGuides,
    feedbackList,
    adminStats,
    loadingData,
    authError,
    toast,
    showToast,
    clearToast,
    signInWithGoogle,
    signOutUser,
    enterDemoMode,
    exitDemoMode,
    resetDemoData,
    createHousehold,
    joinHouseholdByCode,
    updateHouseholdPreferences,
    regenerateInviteCode,
    updateMemberRole,
    removeMember,
    addInventoryItem,
    updateInventoryItem,
    consumeOrDisposeItem,
    deleteInventoryItem,
    seedSamplePantryIntoHousehold,
    addShoppingItem,
    updateShoppingItem,
    deleteShoppingItem,
    moveShoppingItemToInventory,
    saveRecipe,
    updateRecipePlannedDay,
    deleteSavedRecipe,
    markNotificationRead,
    generateExpiryReminders,
    appendChatMessage,
    clearChatHistory,
    updateUserProfileAndPrivacy,
    submitFeedback,
    adminUpsertCategory,
    adminDeleteCategory,
    adminUpsertCuratedRecipe,
    adminDeleteCuratedRecipe,
    adminUpsertWasteGuide,
    adminDeleteWasteGuide,
    adminUpdateFeedback,
    loadAdminOverview,
  };

  return <SproutContext.Provider value={value}>{children}</SproutContext.Provider>;
};

export function useSprout(): SproutContextValue {
  const ctx = useContext(SproutContext);
  if (!ctx) throw new Error('useSprout must be used within SproutProvider');
  return ctx;
}
