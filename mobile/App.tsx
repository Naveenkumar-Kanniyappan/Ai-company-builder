import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform,
  Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Activity, ArrowLeft, ArrowUpRight, Bot, CheckCircle2, ChevronRight, CircleDot, Command, Plus, Send, Sparkles, Users, Workflow } from "lucide-react-native";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:8000";

type WorkItem = { department: string; title: string; description: string; status: string };
type Mission = { id: number; title: string; goal: string; status: string; plan: WorkItem[]; created_at: string };

const palette: Record<string, { bg: string; fg: string; icon: string }> = {
  Research: { bg: "#2B2244", fg: "#C5ACFF", icon: "◈" },
  Development: { bg: "#1C2E48", fg: "#91C4FF", icon: "⌘" },
  QA: { bg: "#1C382F", fg: "#8FE0B7", icon: "✓" },
  DevOps: { bg: "#3A2B21", fg: "#FFC18E", icon: "⌁" },
  Marketing: { bg: "#3A2338", fg: "#F0A6DB", icon: "✳" },
  Operations: { bg: "#252D3C", fg: "#B3C0D5", icon: "◎" }
};

export default function App() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [selected, setSelected] = useState<Mission | null>(null);
  const [goal, setGoal] = useState("");
  const [creating, setCreating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [screen, setScreen] = useState<"home" | "create" | "detail">("home");

  const loadMissions = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/tasks`);
      if (!response.ok) throw new Error("API request failed");
      const data: Mission[] = await response.json();
      setMissions(data);
      setError("");
      if (selected) {
        const updated = data.find(item => item.id === selected.id);
        if (updated) setSelected(updated);
      }
    } catch {
      setError("Cannot connect to the backend. Check that the API is running and the phone can reach its URL.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selected]);

  useEffect(() => { void loadMissions(); }, []);

  const createMission = async () => {
    if (goal.trim().length < 8 || creating) return;
    setCreating(true);
    try {
      const response = await fetch(`${API_URL}/api/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: goal.trim() })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "Mission could not be created");
      setGoal("");
      setSelected(result);
      await loadMissions();
      setScreen("detail");
    } catch (err) {
      Alert.alert("Mission creation failed", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const totalAssignments = useMemo(() => missions.reduce((sum, mission) => sum + mission.plan.length, 0), [missions]);

  const Header = ({ title, back }: { title: string; back?: () => void }) => (
    <View style={styles.header}>
      {back ? <Pressable onPress={back} style={styles.backButton}><ArrowLeft color="#C5D0E5" size={19}/></Pressable> :
        <View style={styles.brandMark}><Command color="#B5C5FF" size={20}/></View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.brandTitle}>{title}</Text>
        <Text style={styles.brandSub}>AUTONOMOUS COMPANY OS</Text>
      </View>
      <View style={styles.live}><View style={styles.liveDot}/><Text style={styles.liveText}>LIVE</Text></View>
    </View>
  );

  const MissionCard = ({ item }: { item: Mission }) => (
    <Pressable style={styles.missionCard} onPress={() => { setSelected(item); setScreen("detail"); }}>
      <View style={styles.missionIcon}><Workflow color="#AFC0FF" size={18}/></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.missionTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.missionMeta}>{item.plan.length} department assignments</Text>
      </View>
      <ArrowUpRight color="#71809B" size={17}/>
    </Pressable>
  );

  const WorkCard = ({ item, index }: { item: WorkItem; index: number }) => {
    const colors = palette[item.department] || palette.Operations;
    return (
      <View style={styles.workCard}>
        <View style={[styles.workIcon, { backgroundColor: colors.bg }]}><Text style={{ color: colors.fg, fontWeight: "700" }}>{colors.icon}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.workTitle}>{index + 1}. {item.title}</Text>
          <Text style={[styles.department, { color: colors.fg }]}>{item.department} MANAGER</Text>
          <Text style={styles.workDescription}>{item.description}</Text>
        </View>
        <View style={styles.queued}><Text style={styles.queuedText}>QUEUED</Text></View>
      </View>
    );
  };

  if (screen === "create") return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#090D18"/>
      <Header title="New mission" back={() => setScreen("home")}/>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.page}>
          <View style={styles.eyebrow}><Sparkles color="#A9B9FF" size={14}/><Text style={styles.eyebrowText}>BRIEF YOUR CEO</Text></View>
          <Text style={styles.heading}>What's the goal?</Text>
          <Text style={styles.subtitle}>Describe the outcome. Your CEO will break it down and delegate work to the right departments.</Text>
          <View style={styles.inputPanel}>
            <View style={styles.ceoRow}><View style={styles.ceoIcon}><Bot color="#B8C7FF" size={19}/></View><View><Text style={styles.cardTitle}>CEO Agent</Text><Text style={styles.cardSub}>Ready to plan your mission</Text></View></View>
            <TextInput
              value={goal} onChangeText={setGoal} multiline
              placeholder="Example: Build a SaaS customer support portal with ticket management, email alerts and an admin dashboard..."
              placeholderTextColor="#68758D" style={styles.goalInput} textAlignVertical="top"
              maxLength={5000}
            />
            <Text style={styles.charCount}>{goal.length}/5000</Text>
          </View>
          <Pressable disabled={goal.trim().length < 8 || creating} onPress={createMission} style={[styles.primaryButton, (goal.trim().length < 8 || creating) && styles.disabled]}>
            {creating ? <ActivityIndicator color="#11182A"/> : <><Text style={styles.primaryText}>Create execution plan</Text><Send color="#11182A" size={16}/></>}
          </Pressable>
          <Text style={styles.safetyNote}>Planning only in this version. External actions and production changes will require your approval.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  if (screen === "detail" && selected) return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#090D18"/>
      <Header title="Mission details" back={() => setScreen("home")}/>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.eyebrow}><Bot color="#A9B9FF" size={14}/><Text style={styles.eyebrowText}>CEO EXECUTION PLAN</Text></View>
        <Text style={styles.heading}>{selected.title}</Text>
        <Text style={styles.subtitle}>{selected.goal}</Text>
        <View style={styles.statusCard}><CircleDot color="#EACB8A" size={15}/><Text style={styles.statusText}>PLAN CREATED · AWAITING EXECUTION ENGINE</Text></View>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Department delegation</Text><Text style={styles.sectionCount}>{selected.plan.length} ITEMS</Text></View>
        {selected.plan.map((item, index) => <WorkCard key={index} item={item} index={index}/>)}
      </ScrollView>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#090D18"/>
      <Header title="Command center"/>
      <FlatList
        data={missions}
        keyExtractor={item => String(item.id)}
        renderItem={({ item }) => <MissionCard item={item}/>}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor="#A9B9FF" onRefresh={() => { setRefreshing(true); void loadMissions(); }}/>}
        ListHeaderComponent={
          <View>
            <View style={styles.eyebrow}><Sparkles color="#A9B9FF" size={14}/><Text style={styles.eyebrowText}>FOUNDER WORKSPACE</Text></View>
            <Text style={styles.heading}>Make it happen<Text style={{ color: "#9AABFF" }}>.</Text></Text>
            <Text style={styles.subtitle}>One goal. A team of AI managers. Work in motion.</Text>
            <Pressable style={styles.launchCard} onPress={() => setScreen("create")}>
              <View style={styles.launchIcon}><Plus color="#10182A" size={22}/></View>
              <View style={{ flex: 1 }}><Text style={styles.launchTitle}>Start a new mission</Text><Text style={styles.launchSub}>Tell your CEO what you want to achieve</Text></View>
              <ChevronRight color="#A9B9FF" size={19}/>
            </Pressable>
            <View style={styles.statsRow}>
              <View style={styles.stat}><Activity color="#BCA8FF" size={17}/><Text style={styles.statValue}>{missions.length}</Text><Text style={styles.statLabel}>MISSIONS</Text></View>
              <View style={styles.stat}><Users color="#91C4FF" size={17}/><Text style={styles.statValue}>{totalAssignments}</Text><Text style={styles.statLabel}>ASSIGNMENTS</Text></View>
              <View style={styles.stat}><CheckCircle2 color="#8FE0B7" size={17}/><Text style={styles.statValue}>0</Text><Text style={styles.statLabel}>COMPLETED</Text></View>
            </View>
            <View style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>Your missions</Text><Text style={styles.sectionSub}>Plans created by your CEO agent</Text></View><Text style={styles.sectionCount}>{missions.length} TOTAL</Text></View>
            {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text><Text style={styles.errorHint}>API: {API_URL}</Text></View> : null}
            {loading ? <ActivityIndicator color="#A9B9FF" style={{ marginTop: 30 }}/> : null}
            {!loading && missions.length === 0 && !error ? <View style={styles.empty}><Bot color="#91A5DC" size={27}/><Text style={styles.emptyTitle}>No missions yet</Text><Text style={styles.emptyText}>Create your first mission. Your CEO will prepare a department-wise plan.</Text></View> : null}
          </View>
        }
        ListFooterComponent={<Text style={styles.footer}>AI COMPANY BUILDER · ANDROID V0.1.0</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#090D18" },
  header: { minHeight: 68, paddingHorizontal: 19, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#20283A", gap: 12 },
  brandMark: { width: 38, height: 38, borderRadius: 11, backgroundColor: "#1B2945", borderWidth: 1, borderColor: "#35466E", alignItems: "center", justifyContent: "center" },
  backButton: { width: 35, height: 35, alignItems: "center", justifyContent: "center" },
  brandTitle: { color: "#EDF1FA", fontSize: 14, fontWeight: "800", letterSpacing: -0.3 },
  brandSub: { color: "#69758E", fontSize: 8, letterSpacing: 1.3, marginTop: 4 },
  live: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: "#294238", borderRadius: 20, paddingVertical: 6, paddingHorizontal: 9 },
  liveDot: { width: 6, height: 6, borderRadius: 4, backgroundColor: "#59D6A0" },
  liveText: { color: "#8FE0B7", fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  page: { padding: 21, paddingBottom: 45 },
  listContent: { padding: 21, paddingBottom: 35 },
  eyebrow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 13, marginBottom: 10 },
  eyebrowText: { color: "#9B AFFF".replace(" ", ""), fontSize: 9, fontWeight: "700", letterSpacing: 1.3 },
  heading: { color: "#F2F4FB", fontSize: 31, fontWeight: "800", letterSpacing: -1.2, marginBottom: 8 },
  subtitle: { color: "#8794AC", fontSize: 12, lineHeight: 19, marginBottom: 23 },
  launchCard: { borderWidth: 1, borderColor: "#394A70", borderRadius: 13, backgroundColor: "#151F35", padding: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  launchIcon: { width: 40, height: 40, borderRadius: 11, backgroundColor: "#A9BAFF", alignItems: "center", justifyContent: "center" },
  launchTitle: { color: "#EEF2FF", fontSize: 13, fontWeight: "700" },
  launchSub: { color: "#8B99B2", fontSize: 10, marginTop: 5 },
  statsRow: { flexDirection: "row", gap: 9, marginTop: 15, marginBottom: 29 },
  stat: { flex: 1, borderWidth: 1, borderColor: "#253047", backgroundColor: "#111A2A", borderRadius: 10, padding: 12 },
  statValue: { color: "#F0F3FC", fontSize: 23, fontWeight: "800", marginTop: 9 },
  statLabel: { color: "#75829A", fontSize: 8, letterSpacing: 1, marginTop: 3 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4, marginBottom: 12 },
  sectionTitle: { color: "#E8EDF8", fontSize: 15, fontWeight: "700" },
  sectionSub: { color: "#7E8BA3", fontSize: 10, marginTop: 4 },
  sectionCount: { color: "#9EACC4", fontSize: 8, letterSpacing: 1, borderWidth: 1, borderColor: "#303B52", paddingHorizontal: 8, paddingVertical: 6, borderRadius: 20 },
  missionCard: { flexDirection: "row", alignItems: "center", gap: 11, padding: 13, backgroundColor: "#111A2A", borderWidth: 1, borderColor: "#263148", borderRadius: 10, marginBottom: 9 },
  missionIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: "#202D48", alignItems: "center", justifyContent: "center" },
  missionTitle: { color: "#E2E9F7", fontSize: 11, fontWeight: "700" },
  missionMeta: { color: "#7E8BA3", fontSize: 9, marginTop: 5 },
  empty: { alignItems: "center", padding: 26, borderWidth: 1, borderColor: "#263148", borderRadius: 11, backgroundColor: "#101827" },
  emptyTitle: { color: "#E2E9F7", fontSize: 12, fontWeight: "700", marginTop: 11 },
  emptyText: { color: "#7E8BA3", fontSize: 10, textAlign: "center", lineHeight: 16, marginTop: 6 },
  footer: { textAlign: "center", color: "#66738B", fontSize: 8, letterSpacing: 1, marginTop: 28 },
  inputPanel: { borderWidth: 1, borderColor: "#354365", backgroundColor: "#121D31", borderRadius: 13, padding: 15 },
  ceoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  ceoIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#27385E", alignItems: "center", justifyContent: "center" },
  cardTitle: { color: "#EAF0FF", fontSize: 12, fontWeight: "700" },
  cardSub: { color: "#8390A9", fontSize: 9, marginTop: 4 },
  goalInput: { minHeight: 150, color: "#EAF0FF", fontSize: 12, lineHeight: 19, paddingTop: 18 },
  charCount: { color: "#6D7A92", fontSize: 9, textAlign: "right" },
  primaryButton: { marginTop: 16, borderRadius: 9, backgroundColor: "#A9BAFF", minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  primaryText: { color: "#11182A", fontSize: 12, fontWeight: "800" },
  disabled: { opacity: 0.45 },
  safetyNote: { color: "#73819A", fontSize: 10, lineHeight: 16, marginTop: 15 },
  statusCard: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#2B261D", borderColor: "#51452E", borderWidth: 1, borderRadius: 8, padding: 11, marginBottom: 20 },
  statusText: { color: "#EACB8A", fontSize: 8, fontWeight: "700", letterSpacing: 0.5 },
  workCard: { flexDirection: "row", gap: 10, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#202A3D", alignItems: "flex-start" },
  workIcon: { width: 29, height: 29, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  workTitle: { color: "#E1E7F4", fontSize: 11, fontWeight: "700", lineHeight: 16 },
  department: { fontSize: 8, fontWeight: "700", letterSpacing: 0.7, marginTop: 4 },
  workDescription: { color: "#7D8AA1", fontSize: 9, lineHeight: 15, marginTop: 6 },
  queued: { borderWidth: 1, borderColor: "#344057", borderRadius: 4, paddingHorizontal: 5, paddingVertical: 4 },
  queuedText: { color: "#8997B0", fontSize: 7, letterSpacing: 0.5 },
  errorBox: { borderWidth: 1, borderColor: "#6B3944", backgroundColor: "#2B1821", borderRadius: 9, padding: 12, marginBottom: 12 },
  errorText: { color: "#FFB6C1", fontSize: 10, lineHeight: 16 },
  errorHint: { color: "#C18A97", fontSize: 9, marginTop: 6 }
});
