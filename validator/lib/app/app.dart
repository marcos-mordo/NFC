import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/theme.dart';
import 'router.dart';

class ValidatorApp extends ConsumerWidget {
  const ValidatorApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(validatorRouterProvider);
    return MaterialApp.router(
      title: 'NFC Validador',
      debugShowCheckedModeBanner: false,
      theme: ValidatorTheme.dark,
      darkTheme: ValidatorTheme.dark,
      themeMode: ThemeMode.dark,
      routerConfig: router,
      locale: const Locale('es', 'ES'),
      supportedLocales: const <Locale>[Locale('es', 'ES')],
      localizationsDelegates: const <LocalizationsDelegate<Object?>>[
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
    );
  }
}
