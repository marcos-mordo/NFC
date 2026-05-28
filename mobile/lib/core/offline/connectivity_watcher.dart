import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Estado de conectividad simplificado: online / offline.
/// La librería devuelve una lista de [ConnectivityResult]; nosotros sólo
/// distinguimos si hay alguno aceptable.
enum AppConnectivity { online, offline }

final connectivityProvider = StreamProvider<AppConnectivity>((ref) async* {
  final connectivity = Connectivity();

  AppConnectivity classify(List<ConnectivityResult> r) {
    final hasNet = r.any((c) =>
        c == ConnectivityResult.mobile ||
        c == ConnectivityResult.wifi ||
        c == ConnectivityResult.ethernet ||
        c == ConnectivityResult.vpn);
    return hasNet ? AppConnectivity.online : AppConnectivity.offline;
  }

  // Estado inicial
  yield classify(await connectivity.checkConnectivity());

  // Stream de cambios
  await for (final r in connectivity.onConnectivityChanged) {
    yield classify(r);
  }
});
