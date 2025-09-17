import { useEffect, useState, useCallback, useRef } from "react"
import {
  View,
  Text,
  Alert,
  FlatList,
  TouchableOpacity,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  RefreshControl,
  ScrollView,
  ActivityIndicator,
  Modal,
  SafeAreaView,
  StatusBar,
} from "react-native"
import RNBluetoothClassic from "react-native-bluetooth-classic"
import NetInfo from "@react-native-community/netinfo"
import Geolocation from "@react-native-community/geolocation"
import { WebView } from "react-native-webview"

const checkCameraPermission = async () => {
  try {
    const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA)

    if (!granted) {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
        title: "Camera Permission",
        message: "This app requires access to your camera",
        buttonNeutral: "Ask Me Later",
        buttonNegative: "Cancel",
        buttonPositive: "OK",
      })
      return result === PermissionsAndroid.RESULTS.GRANTED
    }

    return true
  } catch (err) {
    console.warn("Camera permission error:", err)
    return false
  }
}

export default function App() {
  const [devices, setDevices] = useState<any[]>([])
  const [connectedDevice, setConnectedDevice] = useState<any>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [networkConnected, setNetworkConnected] = useState(false)
  const [bluetoothEnabled, setBluetoothEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [latitude, setLatitude] = useState<any>(null)
  const [longitude, setLongitude] = useState<any>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [printData, setPrintData] = useState<string | null>(null)
  const webviewRef = useRef<any>(null)
  const [currentUrl, setCurrentUrl] = useState("https://nagarnigam-ghaziabad.com/")

  const [isLoading, setIsLoading] = useState(false)
  const rootUrl = "https://nagarnigam-ghaziabad.com/"
  const [isConnected, setIsConnected] = useState(false)

  // Add this state to track if location services are available
  const [locationServicesEnabled, setLocationServicesEnabled] = useState(true)

  // Add this near the top with other refs
  const locationWatchId = useRef<number | null>(null)

  const requestPermissions = async () => {
    if (Platform.OS === "android") {
      try {
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ])

        const cameraGranted = await checkCameraPermission()

        if (!cameraGranted) {
          Alert.alert("Permission Required", "Camera permission is needed for this app to function properly.")
        }
      } catch (err) {
        console.warn("Permission error:", err)
      }
    }
  }

  const checkAllPermissionsAndStates = async () => {
    setLoading(true)

    // Reset states first
    setLocationError(null)
    setLocationServicesEnabled(true)

    await requestPermissions()

    const netInfo = await NetInfo.fetch()
    const isNetConnected = netInfo.isConnected ?? false
    setNetworkConnected(isNetConnected)

    const btEnabled = await RNBluetoothClassic.isBluetoothEnabled()
    setBluetoothEnabled(btEnabled)

    if (!btEnabled) {
      try {
        await RNBluetoothClassic.requestBluetoothEnabled()
        const newBtEnabled = await RNBluetoothClassic.isBluetoothEnabled()
        setBluetoothEnabled(newBtEnabled)
      } catch (err) {
        console.warn("Bluetooth request error:", err)
      }
    }

    // Get initial location with better error handling
    Geolocation.getCurrentPosition(
      (info) => {
        const { latitude, longitude } = info.coords
        console.log("✅ Initial location success:", latitude, longitude)
        setLatitude(latitude)
        setLongitude(longitude)
        setLocationError(null)
        setLocationServicesEnabled(true)
      },
      (error) => {
        console.log("❌ Initial location error:", error.message, error.code)
        setLocationError(error.message)
        setLocationServicesEnabled(false)
        setLatitude(null)
        setLongitude(null)
      },
      {
        timeout: 15000, // Increased timeout
        enableHighAccuracy: false, // Try with lower accuracy first
        maximumAge: 300000, // 5 minutes
      },
    )

    setLoading(false)
  }

  // Updated useEffect with better error handling
  useEffect(() => {
    checkAllPermissionsAndStates()

    // Clear any existing watch
    if (locationWatchId.current !== null) {
      Geolocation.clearWatch(locationWatchId.current)
    }

    // Start watching location continuously
    locationWatchId.current = Geolocation.watchPosition(
      (position) => {
        console.log("✅ Location watch success:", position.coords)
        setLatitude(position.coords.latitude)
        setLongitude(position.coords.longitude)
        setLocationError(null)
        setLocationServicesEnabled(true)
      },
      (error) => {
        console.log("❌ Location watch error:", error.message, error.code)

        // Handle different error types
        if (error.code === 1) {
          setLocationError("Location access denied")
        } else if (error.code === 2) {
          setLocationError("Location unavailable")
        } else if (error.code === 3) {
          setLocationError("Location request timed out")
        } else {
          setLocationError(error.message)
        }

        setLocationServicesEnabled(false)
        setLatitude(null)
        setLongitude(null)
      },
      {
        enableHighAccuracy: false, // Start with lower accuracy
        distanceFilter: 10,
        interval: 5000, // Increased interval
        fastestInterval: 3000,
        timeout: 15000, // Increased timeout
        maximumAge: 60000,
      },
    )

    // Cleanup when component unmounts
    return () => {
      if (locationWatchId.current !== null) {
        Geolocation.clearWatch(locationWatchId.current)
        locationWatchId.current = null
      }
    }
  }, [])

  // Updated effect to show/hide error modal based on system states
  useEffect(() => {
    const isAllGood = networkConnected && bluetoothEnabled && locationServicesEnabled && !locationError
    console.log("System check:", {
      networkConnected,
      bluetoothEnabled,
      locationServicesEnabled,
      locationError,
      isAllGood,
    })

    // Only show error modal if not loading and something is wrong
    if (!loading) {
      setShowErrorModal(!isAllGood)
    }
  }, [networkConnected, bluetoothEnabled, locationServicesEnabled, locationError, loading])

  const TARGET_DEVICE_PREFIXES = ["MT580P", "AcuPrints110", "BTprinter060326"]

  const scanForDevices = async () => {
    setIsScanning(true)
    try {
      const enabled = await RNBluetoothClassic.isBluetoothEnabled()
      if (!enabled) {
        await RNBluetoothClassic.requestBluetoothEnabled()
      }

      const bonded = await RNBluetoothClassic.getBondedDevices()
      const discovered = await RNBluetoothClassic.startDiscovery()

      const allDevices = [...bonded, ...discovered.filter((d) => !bonded.some((b) => b.address === d.address))]

      const filteredDevices = allDevices.filter((device) => {
        const deviceName = (device.name ?? "").toUpperCase()
        return TARGET_DEVICE_PREFIXES.some((prefix) => deviceName.startsWith(prefix.toUpperCase()))
      })

      if (filteredDevices.length === 0) {
        Alert.alert("No Target Devices Found", "Check that your printer is on and in range.")
      } else {
        setDevices(filteredDevices)
        setShowModal(true)
      }
    } catch (err: any) {
      console.warn("Scan error:", err)
      Alert.alert("Scan Error", err.message)
    } finally {
      setIsScanning(false)
    }
  }

  const connectToDevice = async (device: any) => {
    setIsConnecting(true)
    try {
      const connected = await device.connect()
      if (connected) {
        setConnectedDevice(device)
        setIsConnected(true)
        setShowModal(false)
        Alert.alert("Connected", `Connected to ${device.name}`)
      } else {
        Alert.alert("Connection Failed", `Could not connect to ${device.name}`)
      }
    } catch (err: any) {
      Alert.alert("Connection Error", err.message)
    } finally {
      setIsConnecting(false)
    }
  }

  const getInputValue = () => {
    const jsCode = `
      (function() {
        const input = document.getElementById("bluetooth_print_url");
        const value = input ? input.value : "";
        window.ReactNativeWebView.postMessage(value);
      })();
      true;
    `
    webviewRef.current?.injectJavaScript(jsCode)
  }

  const [state, setState] = useState(false)

  const printSampleText = async () => {
    if (!connectedDevice) {
      Alert.alert("No device connected")
      return
    }

    if (!printData) {
      Alert.alert("Fetching ....", "Click on OK and then again on Print.")
      return
    }

    try {
      const ESC = "\x1B"
      const GS = "\x1D"
      const cutPaper = GS + "V" + "\x41" + "\x03"
      const header = `Printed from: ${currentUrl}\n\n`
      const ticket = printData + cutPaper

      await connectedDevice.write(ticket)
      Alert.alert("Print Success", "Receipt printed successfully.")

      if (webviewRef.current && currentUrl) {
        let modifiedUrl = currentUrl

        const pathMatch = currentUrl.match(/index\.php\/([^/]+)\//i)
        const pathName = pathMatch ? pathMatch[1] : ""
        console.log("Path Name:", pathName)
        console.log("Current URL:", currentUrl)

        const urlLower = currentUrl.toLowerCase()
        if (urlLower.includes("demandreceipt") && !urlLower.includes("demand_print=success")) {
          if (!modifiedUrl.endsWith("/")) modifiedUrl += "/"
          modifiedUrl += "demand_print=success"
          console.log(`✅ (${pathName}) Updating URL to:`, modifiedUrl)
        }

        if (urlLower.includes("paymentreceipt") && !urlLower.includes("payment_print=success")) {
          if (!modifiedUrl.endsWith("/")) modifiedUrl += "/"
          modifiedUrl += "payment_print=success"
          console.log(`✅ (${pathName}) Updating URL to:`, modifiedUrl)
        }

        webviewRef.current.injectJavaScript(`
          window.history.replaceState({}, '', '${modifiedUrl}');
          true;
        `)

        console.log("printData", printData)
      }

      if (printData?.length > 0) {
        setState(true)
        setTimeout(() => {
          setState(false)
          setPrintData("")
        }, 5000)
      }
    } catch (err: any) {
      console.log("❌ Print Error:", err.message)
      Alert.alert("Print Failed", err.message)
    }
  }

  const forceRefresh = async () => {
    console.log("🔄 Force refreshing...")

    // Clear existing location watch
    if (locationWatchId.current !== null) {
      Geolocation.clearWatch(locationWatchId.current)
      locationWatchId.current = null
    }

    // Reset all states
    setLocationError(null)
    setLocationServicesEnabled(true)
    setLatitude(null)
    setLongitude(null)
    setShowErrorModal(false)

    // Wait a moment then restart everything
    setTimeout(() => {
      checkAllPermissionsAndStates()

      // Restart location watching
      locationWatchId.current = Geolocation.watchPosition(
        (position) => {
          console.log("✅ Location watch success after retry:", position.coords)
          setLatitude(position.coords.latitude)
          setLongitude(position.coords.longitude)
          setLocationError(null)
          setLocationServicesEnabled(true)
        },
        (error) => {
          console.log("❌ Location watch error after retry:", error.message, error.code)
          setLocationError(error.message)
          setLocationServicesEnabled(false)
          setLatitude(null)
          setLongitude(null)
        },
        {
          enableHighAccuracy: true, // Try high accuracy on retry
          distanceFilter: 0,
          interval: 3000,
          fastestInterval: 1000,
          timeout: 20000,
          maximumAge: 10000,
        },
      )
    }, 1000)
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await forceRefresh()
    setRefreshing(false)
  }, [])

  const allSystemsGo = networkConnected && bluetoothEnabled && locationServicesEnabled && !locationError

  console.log("locationError", locationError)
  console.log("locationServicesEnabled", locationServicesEnabled)
  console.log("allSystemsGo:", allSystemsGo)
  console.log("showErrorModal", showErrorModal)

  const disconnectDevice = async () => {
    if (connectedDevice) {
      try {
        await connectedDevice.disconnect()
        setConnectedDevice(null)
        setIsConnected(false)
        Alert.alert("Disconnected", "Bluetooth device disconnected.")
      } catch (error) {
        Alert.alert("Error", "Failed to disconnect device.")
      }
    }
  }

  console.log("loading", loading)

  // Add this useEffect to reload WebView when location is restored
  useEffect(() => {
    if (latitude && longitude && webviewRef.current && !locationError) {
      console.log("🔄 Reloading WebView with new location")
      webviewRef.current.reload()
    }
  }, [latitude, longitude, locationError])

  return (
    <>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }}>
        <StatusBar backgroundColor="#ffffff" barStyle="dark-content" translucent={false} />
        <View style={{ flex: 1, backgroundColor: "#007bff" }}>
          <ScrollView
            style={{ flex: 1 }}
            scrollEventThrottle={16}
            // refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            contentContainerStyle={{ backgroundColor: "#fff", flexGrow: 1 }}
          >
            {loading ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" color="green" />
                <Text>Checking system status...</Text>
              </View>
            ) : isScanning ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" color="green" />
                <Text>Finding Devices...</Text>
              </View>
            ) : allSystemsGo ? (
              <View style={{ flex: 1 }}>
                {isLoading && (
                  <View style={styles.loaderContainer}>
                    <ActivityIndicator size="large" color="green" />
                    <Text>Loading....</Text>
                  </View>
                )}
                <View style={{ flex: 1, paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0 }}>
                  <WebView
                    ref={webviewRef}
                    source={{ uri: state === true ? "https://nagarnigam-ghaziabad.com/webDashboard" : currentUrl }}
                    javaScriptEnabled={true}
                    domStorageEnabled={true}
                    onLoadStart={() => setIsLoading(true)}
                    onLoadEnd={() => setIsLoading(false)}
                    originWhitelist={["*"]}
                    onNavigationStateChange={(navState) => {
                      const url = navState.url
                      setCurrentUrl(url)
                      console.log("==========", url)
                    }}
                    onMessage={(event) => {
                      const inputValue = event.nativeEvent.data
                      console.log("Bluetooth Print URL:", inputValue)

                      setLoading(true)
                      fetch(inputValue)
                        .then((res) => res.text())
                        .then((text) => {
                          setPrintData(text)
                          setLoading(false)
                        })
                        .catch((err) => {
                          Alert.alert("Fetch Failed", err.message)
                          setLoading(false)
                        })
                    }}
                    injectedJavaScript={`
                      (function() {
                        // Fill coordinates
                        const fillCoords = () => {
                          const latitudeInput = document.getElementById('latitude');
                          const longitudeInput = document.getElementById('longitude');
                          if (latitudeInput && longitudeInput) {
                            latitudeInput.value = '${latitude || ""}';
                            longitudeInput.value = '${longitude || ""}';
                          } else {
                            setTimeout(fillCoords, 500);
                          }
                        };
                        fillCoords();

                        // Disable text copy, selection, and context menu
                        const disableCopy = () => {
                          const style = document.createElement('style');
                          style.innerHTML = \`
                            * {
                              -webkit-user-select: none !important;
                              -moz-user-select: none !important;
                              -ms-user-select: none !important;
                              user-select: none !important;
                            }
                          \`;
                          document.head.appendChild(style);

                          document.addEventListener('copy', (e) => e.preventDefault());
                          document.addEventListener('cut', (e) => e.preventDefault());
                          document.addEventListener('contextmenu', (e) => e.preventDefault());
                        };
                        disableCopy();
                      })();
                      true;
                    `}
                  />
                </View>

                <View style={{ flexDirection: "row", position: "absolute", bottom: 100 }}>
                  <TouchableOpacity style={{ backgroundColor: "green", padding: 0, margin: 0 }} onPress={onRefresh}>
                    <Text style={{ color: "#fff", fontWeight: "bold", fontSize: 30, padding: 5, marginTop: -6 }}>
                      ⟳
                    </Text>
                  </TouchableOpacity>
                </View>

               
                <Modal visible={showModal} transparent animationType="slide">
                  <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                      <Text style={{ fontWeight: "bold", fontSize: 18, marginBottom: 10 }}>
                        Select a Bluetooth Device
                      </Text>
                      <FlatList
                        data={devices}
                        keyExtractor={(item) => item.address}
                        renderItem={({ item }) => (
                          <TouchableOpacity
                            disabled={isConnecting}
                            onPress={() => connectToDevice(item)}
                            style={styles.deviceItem}
                          >
                            <Text style={{ fontWeight: "bold" }}>{item.name || "Unnamed Device"}</Text>
                            <Text style={{ fontSize: 12 }}>{item.address}</Text>
                          </TouchableOpacity>
                        )}
                      />
                      <TouchableOpacity onPress={() => setShowModal(false)} style={styles.closeButton}>
                        <Text style={{ color: "#fff", fontWeight: "bold" }}>Close</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Modal>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </SafeAreaView>

      {/* Error Modal - Now outside the main content flow */}
      <Modal visible={showErrorModal} transparent animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={{ fontSize: 18, fontWeight: "bold", marginBottom: 10 }}>Required Services Not Enabled</Text>
            {!networkConnected && <Text style={styles.errorText}>📶 Internet is OFF</Text>}
            {!bluetoothEnabled && <Text style={styles.errorText}>🔵 Bluetooth is OFF</Text>}
            {(!locationServicesEnabled || locationError) && (
              <Text style={styles.errorText}>
                📍 GPS/Location is OFF or unavailable
                {locationError && `: ${locationError}`}
              </Text>
            )}
            <TouchableOpacity onPress={forceRefresh} style={styles.closeButton}>
              <Text style={{ color: "#fff", fontWeight: "bold" }}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  deviceItem: {
    padding: 15,
    backgroundColor: "#f2f2f2",
    borderRadius: 8,
    marginTop: 10,
    borderColor: "#ccc",
    borderWidth: 1,
  },
  floatingButton: {
    position: "absolute",
    bottom: 20,
    right: 20,
    backgroundColor: "green",
    borderRadius: 30,
    paddingVertical: 15,
    paddingHorizontal: 20,
    elevation: 5,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 20,
    maxHeight: "80%",
  },
  closeButton: {
    marginTop: 20,
    backgroundColor: "green",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  loaderContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  errorText: {
    marginVertical: 5,
    fontSize: 16,
    color: "#d32f2f",
  },
})
