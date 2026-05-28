import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/app.dart';
import 'core/kiosk.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await KioskMode.enable();
  runApp(const ProviderScope(child: ValidatorApp()));
}
