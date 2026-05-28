import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'storage.dart';

/// FutureProvider que expone el token actual del validador.
///
/// La UI lo usa para decidir router: sin token → onboarding; con token → idle.
/// Tras escribir o limpiar el token, hay que invalidar este provider.
final serviceTokenProvider = FutureProvider<String?>((ref) async {
  final storage = ref.watch(validatorStorageProvider);
  return storage.readToken();
});
