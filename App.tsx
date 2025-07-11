import React, { useEffect, useState, useCallback, useRef } from 'react';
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
  Dimensions,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import RNBluetoothClassic from 'react-native-bluetooth-classic';
import NetInfo from '@react-native-community/netinfo';
import Geolocation from '@react-native-community/geolocation';
import { WebView } from 'react-native-webview';


const checkCameraPermission = async () => {
  try {
    const granted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.CAMERA
    );

    if (!granted) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Camera Permission',
          message: 'This app requires access to your camera',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    return true;
  } catch (err) {
    console.warn('Camera permission error:', err);
    return false;
  }
};


export default function App() {
  const [devices, setDevices] = useState<any[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<any>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [networkConnected, setNetworkConnected] = useState(false);
  const [bluetoothEnabled, setBluetoothEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [latitude, setLatitude] = useState<any>(null);
  const [longitude, setLongitude] = useState<any>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [printData, setPrintData] = useState<string | null>(null);
  const webviewRef = useRef<any>(null);
  const [currentUrl, setCurrentUrl] = useState(
    'https://birabiharservices.com/',
  );

  const [isLoading, setIsLoading] = useState(true);
  const rootUrl = 'https://birabiharservices.com/';
  const [isConnected, setIsConnected] = useState(false);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ]);

        // Explicitly handle CAMERA separately
        const cameraGranted = await checkCameraPermission();

        if (!cameraGranted) {
          Alert.alert('Permission Required', 'Camera permission is needed for this app to function properly.');
        }
      } catch (err) {
        console.warn('Permission error:', err);
      }
    }
  };

  const checkAllPermissionsAndStates = async () => {
    setLoading(true);

    await requestPermissions();

    const netInfo = await NetInfo.fetch();
    const isNetConnected = netInfo.isConnected ?? false;
    setNetworkConnected(isNetConnected);

    // Get Location and Wait for it
    const getLocation = () => {
      return new Promise((resolve) => {
        Geolocation.getCurrentPosition(
          info => {
            const { latitude, longitude } = info.coords;
            setLatitude(latitude);
            setLongitude(longitude);
            setLocationError(null);
            resolve(true);
          },
          error => {
            setLocationError(error.message);
            resolve(false);
          },
          {
            timeout: 10000,
            enableHighAccuracy: true,
            maximumAge: 60000,
          }
        );
      });
    };

    const locationSuccess = await getLocation();

    // Check Bluetooth
    let btEnabled = await RNBluetoothClassic.isBluetoothEnabled();
    setBluetoothEnabled(btEnabled);

    if (!btEnabled) {
      try {
        await RNBluetoothClassic.requestBluetoothEnabled();
        btEnabled = true;
      } catch (err) {
        console.warn('Bluetooth request error:', err);
        btEnabled = false;
      }
    }

    // Wait a short delay to ensure all state values are populated
    setTimeout(() => {
      const isAllGood =
        isNetConnected &&
        btEnabled &&
        locationSuccess &&
        !locationError &&
        latitude !== null &&
        longitude !== null;

      setShowErrorModal(!isAllGood);
      setLoading(false);
    }, 1000);
  };


  // const checkAllPermissionsAndStates = async () => {
  //   setLoading(true);
  //   await requestPermissions();

  //   const netInfo = await NetInfo.fetch();
  //   const isNetConnected = netInfo.isConnected ?? false;

  //   Geolocation.getCurrentPosition(
  //     info => {
  //       const { latitude, longitude } = info.coords;
  //       setLatitude(latitude);
  //       setLongitude(longitude);
  //       // setLoc(info);
  //     },
  //     error => {
  //       setLocationError(error.message);
  //     },
  //     {
  //       timeout: 10000,
  //       enableHighAccuracy: false,
  //       maximumAge: 60000,
  //     }
  //   );

  //   setNetworkConnected(isNetConnected);

  //   const btEnabled = await RNBluetoothClassic.isBluetoothEnabled();
  //   setBluetoothEnabled(btEnabled);

  //   if (!btEnabled) {
  //     try {
  //       await RNBluetoothClassic.requestBluetoothEnabled();
  //     } catch (err) {
  //       console.warn('Bluetooth request error:', err);
  //     }
  //   }

  //   const isAllGood =
  //     isNetConnected && btEnabled && latitude && longitude && !locationError;
  //   setShowErrorModal(!isAllGood);
  //   setLoading(false);
  // };

  useEffect(() => {
    const watchId = Geolocation.watchPosition(
      info => {
        const { latitude, longitude } = info.coords;
        setLatitude(latitude);
        setLongitude(longitude);

        if (webviewRef.current) {
          const message = JSON.stringify({ latitude, longitude });
          console.log("message", message)
          webviewRef.current.postMessage(message);
        }
      },
      error => {
        setLocationError(error.message);
        console.warn('Geolocation error:', error.message);
      },
      {
        enableHighAccuracy: true,
        distanceFilter: 1,
        interval: 1000,
        fastestInterval: 500,
      }
    );

    return () => {
      Geolocation.clearWatch(watchId);
    };
  }, [latitude, longitude]);


  useEffect(() => {
    checkAllPermissionsAndStates();
  }, []);

  useEffect(() => {
  const unsubscribeNetInfo = NetInfo.addEventListener(state => {
    setNetworkConnected(state.isConnected ?? false);
  });

  const intervalId = setInterval(async () => {
    // 🔄 Check Bluetooth
    const btEnabled = await RNBluetoothClassic.isBluetoothEnabled();
    setBluetoothEnabled(btEnabled);

    // 📍 Check if location has updated recently
    Geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        setLatitude(latitude);
        setLongitude(longitude);
        setLocationError(null);
      },
      err => {
        setLocationError(err.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 10000,
      }
    );

    // 🧠 Decide if all is good
    const isAllGood =
      bluetoothEnabled &&
      networkConnected &&
      latitude !== null &&
      longitude !== null &&
      !locationError;

    setShowErrorModal(!isAllGood);
  }, 5000); // Check every 5 seconds

  return () => {
    clearInterval(intervalId);
    unsubscribeNetInfo();
  };
}, [bluetoothEnabled, networkConnected, latitude, longitude, locationError]);



  const TARGET_DEVICE_PREFIXES = ['MT580P', 'AcuPrints110', 'BTprinter060326'];

  const scanForDevices = async () => {
    setIsScanning(true);
    try {
      const enabled = await RNBluetoothClassic.isBluetoothEnabled();
      if (!enabled) {
        await RNBluetoothClassic.requestBluetoothEnabled();
      }

      const bonded = await RNBluetoothClassic.getBondedDevices();
      const discovered = await RNBluetoothClassic.startDiscovery();

      // Combine and filter based on name
      const allDevices = [
        ...bonded,
        ...discovered.filter(d => !bonded.some(b => b.address === d.address)),
      ];

      const filteredDevices = allDevices.filter(device => {
        const deviceName = (device.name ?? '').toUpperCase();
        return TARGET_DEVICE_PREFIXES.some(prefix =>
          deviceName.startsWith(prefix.toUpperCase()),
        );
      });

      if (filteredDevices.length === 0) {
        Alert.alert(
          'No Target Devices Found',
          'Check that your printer is on and in range.',
        );
      } else {
        setDevices(filteredDevices);
        setShowModal(true);
      }
    } catch (err: any) {
      console.warn('Scan error:', err);
      Alert.alert('Scan Error', err.message);
    } finally {
      setIsScanning(false);
    }
  };

  const connectToDevice = async (device: any) => {
    setIsConnecting(true);
    try {
      const connected = await device.connect();
      if (connected) {
        setConnectedDevice(device);
        setIsConnected(true);

        setShowModal(false);
        Alert.alert('Connected', `Connected to ${device.name}`);
      } else {
        Alert.alert('Connection Failed', `Could not connect to ${device.name}`);
      }
    } catch (err: any) {
      Alert.alert('Connection Error', err.message);
    } finally {
      setIsConnecting(false);
    }
  };

  const getInputValue = () => {
    const jsCode = `
      (function() {
        const input = document.getElementById("bluetooth_print_url");
        const value = input ? input.value : "";
        window.ReactNativeWebView.postMessage(value);
      })();
      true;
    `;
    webviewRef.current?.injectJavaScript(jsCode);
  };

  const [state, setState] = useState(false)

  const printSampleText = async () => {
    if (!connectedDevice) {
      Alert.alert('No device connected');
      return;
    }

    if (!printData) {
      Alert.alert('Fetching ....', 'Click on OK and then again on Print.');
      return;
    }

    try {
      const ESC = '\x1B';
      const GS = '\x1D';
      const cutPaper = GS + 'V' + '\x41' + '\x03';
      const header = `Printed from: ${currentUrl}\n\n`;
      const ticket = printData + cutPaper;

      // Perform the print operation
      await connectedDevice.write(ticket);
      Alert.alert('Print Success', 'Receipt printed successfully.');


      if (webviewRef.current && currentUrl) {
        let modifiedUrl = currentUrl;

        const pathMatch = currentUrl.match(/index\.php\/([^/]+)\//i);
        const pathName = pathMatch ? pathMatch[1] : '';
        console.log("Path Name:", pathName);
        console.log("Current URL:", currentUrl);

        // Case-insensitive check for demandReceipt and paymentReceipt
        const urlLower = currentUrl.toLowerCase();
        if (urlLower.includes('demandreceipt') && !urlLower.includes('demand_print=success')) {
          if (!modifiedUrl.endsWith('/')) modifiedUrl += '/';
          modifiedUrl += 'demand_print=success';
          console.log(`✅ (${pathName}) Updating URL to:`, modifiedUrl);
        }

        if (urlLower.includes('paymentreceipt') && !urlLower.includes('payment_print=success')) {
          if (!modifiedUrl.endsWith('/')) modifiedUrl += '/';
          modifiedUrl += 'payment_print=success';
          console.log(`✅ (${pathName}) Updating URL to:`, modifiedUrl);
        }

        // Update the current URL in the WebView
        webviewRef.current.injectJavaScript(`
          window.history.replaceState({}, '', '${modifiedUrl}');
          true;
        `);

        console.log("printData", printData)


      }

      if (printData?.length > 0) {
        setState(true);
        setTimeout(() => {
          setState(false);
          setPrintData('')
        }, 5000); // Reset state after 5 seconds
      }

    } catch (err: any) {
      console.log("❌ Print Error:", err.message);
      Alert.alert('Print Failed', err.message);
    }
  };

  const scrollOffsetY = useRef(0);

  const onRefresh = useCallback(async () => {
    // if (scrollOffsetY.current > 0) {
    //   // Prevent refresh if not at top
    //   return;
    // }

    setRefreshing(true);
    await checkAllPermissionsAndStates();
    setRefreshing(false);
  }, []);

  const allSystemsGo =
    networkConnected &&
    bluetoothEnabled &&
    latitude &&
    longitude &&
    !locationError;

  const disconnectDevice = async () => {
    if (connectedDevice) {
      try {
        await connectedDevice.disconnect();
        setConnectedDevice(null);
        Alert.alert('Disconnected', 'Bluetooth device disconnected.');
      } catch (error) {
        Alert.alert('Error', 'Failed to disconnect device.');
      }
    }
  };

  const openCamera = () => {
    Alert.alert('Camera', 'Open camera functionality not implemented yet.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <StatusBar backgroundColor="#ffffff" barStyle="dark-content" translucent={false} />
      <View style={{ flex: 1, backgroundColor: '#007bff' }}>
        <ScrollView
          style={{ flex: 1 }}
          // onScroll={handleScroll}
          scrollEventThrottle={16}
          // refreshControl={
          //   <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          // }
          contentContainerStyle={{ backgroundColor: '#fff', flexGrow: 1 }}
        >

          {loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#007bff" />
              <Text>Checking system status...</Text>
            </View>
          ) : isScanning ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#007bff" />
              <Text>Finding Devices...</Text>
            </View>
          ) : allSystemsGo ? (
            <View style={{ flex: 1 }}>
              {isLoading && (
                <View style={styles.loaderContainer}>
                  <ActivityIndicator size="large" color="#0000ff" />
                  <Text>Loading....</Text>
                </View>
              )}
              <View style={{ flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>
                <WebView
                  ref={webviewRef}
                  source={{ uri: state === true ? 'https://birabiharservices.com/webDashboard' : currentUrl }}

                  // source={{ uri: 'https://birabiharservices.com/webDashboard' }}
                  javaScriptEnabled={true}
                  domStorageEnabled={true}
                  onLoadStart={() => setIsLoading(true)}
                  onLoadEnd={() => setIsLoading(false)}
                  originWhitelist={['*']}
                  onNavigationStateChange={navState => {
                    const url = navState.url;
                    setCurrentUrl(url);
                    console.log("==========", url);
                  }}

                  onMessage={event => {
                    const inputValue = event.nativeEvent.data;
                    console.log("Bluetooth Print URL:", inputValue);

                    setLoading(true);
                    fetch(inputValue)
                      .then(res => res.text())
                      .then(text => {
                        setPrintData(text);
                        setLoading(false);
                      })
                      .catch(err => {
                        Alert.alert('Fetch Failed', err.message);
                        setLoading(false);
                      });
                  }}
                  injectedJavaScript={`
    (function() {
      // Fill coordinates
      const fillCoords = () => {
        const latitudeInput = document.getElementById('latitude');
        const longitudeInput = document.getElementById('longitude');
        if (latitudeInput && longitudeInput) {
          latitudeInput.value = '${latitude}';
          longitudeInput.value = '${longitude}';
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

                //                 injectedJavaScript={`
                //   (function waitForInputs() {
                //     const latitudeInput = document.getElementById('latitude');
                //     const longitudeInput = document.getElementById('longitude');
                //     if (latitudeInput && longitudeInput) {
                //       latitudeInput.value = '${latitude}';
                //       longitudeInput.value = '${longitude}';
                //     } else {
                //       setTimeout(waitForInputs, 500);
                //     }
                //   })();
                //   true;
                // `}
                />
              </View>

              <View style={{ flexDirection: 'row', position: 'absolute', bottom: 20, right: 20 }}>
                {isConnected && connectedDevice ? (
                  <>
                    {/* Print Button */}
                    <TouchableOpacity
                      style={{ backgroundColor: '#007bff', padding: 10, borderRadius: 50, margin: 2 }}
                      onPress={() => {
                        getInputValue();
                        setTimeout(() => printSampleText(), 500);
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>🖨️ Print - <Text style={{ color: '#44FFFF', }}>C</Text></Text>
                    </TouchableOpacity>


                    {/* Disconnect Button */}
                    <TouchableOpacity
                      style={[{ backgroundColor: '#ff4444', padding: 10, borderRadius: 50, margin: 2 }]}
                      onPress={disconnectDevice}
                    >
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>🚫 Disconnect</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={{ backgroundColor: '#007bff', padding: 10, borderRadius: 50, margin: 2 }}
                      onPress={openCamera}
                    >
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>🖨️ Scan </Text>
                    </TouchableOpacity>

                  </>
                ) : (
                  /* Scan Device Button */
                  <TouchableOpacity
                    style={[
                      styles.floatingButton,
                      currentUrl === rootUrl ? { backgroundColor: 'gray' } : { backgroundColor: '#007bff' },
                    ]}
                    disabled={currentUrl === rootUrl}
                    onPress={scanForDevices}
                  >
                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>🔍 Scan Device</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Modal visible={showModal} transparent animationType="slide">
                <View style={styles.modalContainer}>
                  <View style={styles.modalContent}>
                    <Text
                      style={{ fontWeight: 'bold', fontSize: 18, marginBottom: 10 }}>
                      Select a Bluetooth Device
                    </Text>
                    <FlatList
                      data={devices}
                      keyExtractor={item => item.address}
                      renderItem={({ item }) => (
                        <TouchableOpacity
                          disabled={isConnecting}
                          onPress={() => connectToDevice(item)}
                          style={styles.deviceItem}>
                          <Text style={{ fontWeight: 'bold' }}>
                            {item.name || 'Unnamed Device'}
                          </Text>
                          <Text style={{ fontSize: 12 }}>{item.address}</Text>
                        </TouchableOpacity>
                      )}
                    />
                    <TouchableOpacity
                      onPress={() => setShowModal(false)}
                      style={styles.closeButton}>
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>Close</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Modal>
            </View>
          ) : (
            <Modal visible={showErrorModal} transparent animationType="slide">
              <View style={styles.modalContainer}>
                <View style={styles.modalContent}>
                  <Text
                    style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>
                    Required Services Not Enabled
                  </Text>
                  {!networkConnected && <Text>📶 Internet is OFF</Text>}
                  {!bluetoothEnabled && <Text>🔵 Bluetooth is OFF</Text>}
                  {locationError && <Text>📍 Location Error: {locationError}</Text>}
                  <TouchableOpacity
                    onPress={checkAllPermissionsAndStates}
                    style={styles.closeButton}>
                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>Retry</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// Styles remain unchanged
const styles = StyleSheet.create({
  deviceItem: {
    padding: 15,
    backgroundColor: '#f2f2f2',
    borderRadius: 8,
    marginTop: 10,
    borderColor: '#ccc',
    borderWidth: 1,
  },
  floatingButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#007bff',
    borderRadius: 30,
    paddingVertical: 15,
    paddingHorizontal: 20,
    elevation: 5,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    maxHeight: '80%',
  },
  closeButton: {
    marginTop: 20,
    backgroundColor: '#007bff',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  loaderContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
});