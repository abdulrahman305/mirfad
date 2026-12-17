import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { ACCOUNT, LOGIN, badgeDestination, decideNavigation } from './src/navigation';

const colors = { green: '#17483B', ink: '#172B25', paper: '#FCFAF6', line: '#DBE6DE', white: '#FFFFFF' };

function Button({ title, onPress, primary = false }: {title: string; onPress: () => void; primary?: boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={[styles.button, primary && styles.primary]}>
    <Text style={[styles.buttonText, primary && styles.primaryText]}>{title}</Text>
  </Pressable>;
}

function Workspace() {
  const web = useRef<WebView<unknown>>(null);
  const scannerLocked = useRef(false);
  const microsoftAlertOpen = useRef(false);
  const [target, setTarget] = useState({uri: ACCOUNT, id: 0});
  const [canBack, setCanBack] = useState(false);
  const [scanner, setScanner] = useState(false);
  const [problem, setProblem] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const go = useCallback((uri: string) => {
    setProblem(false);
    setCanBack(false);
    setTarget(previous => ({uri, id: previous.id + 1}));
  }, []);
  const retry = () => {
    setProblem(false);
    web.current?.reload();
  };
  const openExternal = useCallback(async (safeUrl: typeof LOGIN | typeof ACCOUNT) => {
    try { await Linking.openURL(safeUrl); } catch {
      Alert.alert('تعذّر فتح المتصفح', 'افتح mirfad.me من متصفح جهازك.');
    }
  }, []);

  const shouldLoad = useCallback((raw: string) => {
    const action = decideNavigation(raw);
    if (action === 'internal') return true;
    if (action === 'microsoft' && !microsoftAlertOpen.current) {
      microsoftAlertOpen.current = true;
      Alert.alert('دخول مايكروسوفت', 'في هذه النسخة التجريبية، افتح مِرفاد في متصفحك للدخول بحساب المدرسة. جلسة المتصفح ما تنتقل للتطبيق بعد.', [
        { text: 'إلغاء', style: 'cancel', onPress: () => { microsoftAlertOpen.current = false; } },
        { text: 'فتح مِرفاد', onPress: () => { microsoftAlertOpen.current = false; void openExternal(LOGIN); } }
      ], { cancelable: true, onDismiss: () => { microsoftAlertOpen.current = false; } });
    }
    return false;
  }, [openExternal]);

  const closeScanner = useCallback(() => { scannerLocked.current = true; setScanner(false); }, []);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (scanner) { closeScanner(); return true; }
      if (canBack) { setProblem(false); web.current?.goBack(); return true; }
      return false;
    });
    return () => listener.remove();
  }, [scanner, canBack, closeScanner]);

  async function startScanner() {
    let enabled = permission?.granted;
    try {
      if (!enabled) enabled = (await requestPermission()).granted;
    } catch { enabled = false; }
    if (!enabled) {
      Alert.alert('الكاميرا غير متاحة', 'اسمح لمِرفاد باستخدام الكاميرا من إعدادات جهازك عشان تمسح باركود الحضور.');
      return;
    }
    scannerLocked.current = false;
    setScanner(true);
  }

  function onScan(raw: string) {
    if (scannerLocked.current) return;
    scannerLocked.current = true;
    const destination = badgeDestination(raw);
    setScanner(false);
    if (destination) go(destination);
    else Alert.alert('الرمز مو من مِرفاد', 'امسح باركود الحضور اللي صدر من مِرفاد.');
  }

  return <SafeAreaView style={styles.root}>
    <StatusBar style="dark" />
    <View style={styles.top}>
      <View style={styles.brandRow}>
        <Text style={styles.mark} accessibilityElementsHidden>م</Text>
        <Text accessibilityRole="header" style={styles.brand}>مِرفاد</Text>
      </View>
      <View style={styles.tools}>
        <Button title="مساحة العمل" onPress={() => go(ACCOUNT)} />
        <Button title="مسح الحضور" onPress={() => void startScanner()} primary />
        {canBack ? <Button title="رجوع" onPress={() => { setProblem(false); web.current?.goBack(); }} /> : null}
      </View>
    </View>
    <View style={styles.content}>
      <WebView<unknown> ref={web} key={target.id} source={{uri: target.uri}} style={styles.web}
        originWhitelist={['*']} onShouldStartLoadWithRequest={request => shouldLoad(request.url)}
        onOpenWindow={({nativeEvent}) => {
          if (shouldLoad(nativeEvent.targetUrl) && nativeEvent.targetUrl.startsWith('https://')) go(nativeEvent.targetUrl);
        }}
        onNavigationStateChange={state => setCanBack(state.canGoBack)}
        onError={() => setProblem(true)}
        onHttpError={({nativeEvent}) => {
          if (nativeEvent.statusCode >= 500 && nativeEvent.url.split('#')[0] === target.uri.split('#')[0]) setProblem(true);
        }}
        startInLoadingState renderLoading={() => <ActivityIndicator accessibilityLabel="جارٍ التحميل" style={styles.loader} color={colors.green} />}
        renderError={() => <View />}
        javaScriptEnabled domStorageEnabled
        sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false}
        allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never" setSupportMultipleWindows javaScriptCanOpenWindowsAutomatically={false}
        allowsBackForwardNavigationGestures
      />
      {problem && <View style={styles.errorBox}>
        <Text accessibilityRole="header" style={styles.errorText}>تعذّر الاتصال بمِرفاد</Text>
        <Button title="إعادة المحاولة" primary onPress={retry} />
        <Button title="فتح في المتصفح" onPress={() => void openExternal(ACCOUNT)} />
      </View>}
    </View>
    <Modal visible={scanner} animationType="slide" onRequestClose={closeScanner}>
      <SafeAreaView style={styles.scanner}>
        <View style={styles.top}>
          <Text accessibilityRole="header" style={styles.brand}>مسح باركود الحضور</Text>
          <Button title="إغلاق الكاميرا" onPress={closeScanner} />
        </View>
        <CameraView style={styles.camera} facing="back"
          barcodeScannerSettings={{barcodeTypes:['qr']}}
          onBarcodeScanned={({data}) => onScan(data)}
          onMountError={() => { closeScanner(); Alert.alert('تعذّر تشغيل الكاميرا', 'جرّب تفتحها مرة ثانية.'); }}
        />
        <Text style={styles.instructions}>خلّ الرمز قدّام الكاميرا. راجع الاسم في مِرفاد قبل تأكيد الحضور.</Text>
      </SafeAreaView>
    </Modal>
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><Workspace /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  top: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, gap: 9, backgroundColor: colors.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, alignItems: 'stretch' },
  brandRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  mark: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.green, color: colors.white, fontSize: 22, lineHeight: 34, textAlign: 'center', fontWeight: '700', overflow: 'hidden' },
  brand: { textAlign: 'right', color: colors.ink, fontSize: 22, fontWeight: '700' },
  tools: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  button: { minHeight: 44, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9, justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  primary: { borderColor: colors.green, backgroundColor: colors.green },
  buttonText: { textAlign: 'center', color: colors.green, fontWeight: '600' },
  primaryText: { color: colors.white },
  content: { flex: 1 },
  web: { flex: 1, backgroundColor: colors.paper },
  loader: { ...StyleSheet.absoluteFill },
  errorBox: { ...StyleSheet.absoluteFill, gap: 12, backgroundColor: colors.paper, justifyContent: 'center', alignItems: 'center', padding: 20 },
  errorText: { fontWeight: '700', color: colors.ink, fontSize: 18 },
  scanner: { flex: 1, backgroundColor: colors.paper },
  camera: { flex: 1 },
  instructions: { textAlign: 'right', color: colors.ink, padding: 16 },
});

