import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../generated/locale_keys.g.dart';

class BookingDemo extends StatefulWidget {
  const BookingDemo({super.key});

  @override
  State<BookingDemo> createState() => _BookingDemoState();
}

class _BookingDemoState extends State<BookingDemo> {
  String? selected;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      locale: context.locale,
      supportedLocales: context.supportedLocales,
      localizationsDelegates: context.localizationDelegates,
      theme: ThemeData(colorSchemeSeed: const Color(0xff96395d)),
      home: Scaffold(
        appBar: AppBar(title: const Text('Make Up Booking')),
        body: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Text(context.tr(LocaleKeys.chooseMakeup),
                style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 16),
            for (final key in [LocaleKeys.partyMakeup, LocaleKeys.bridalMakeup])
              Card(
                child: ListTile(
                  title: Text(context.tr(key)),
                  selected: selected == key,
                  trailing: Icon(selected == key
                      ? Icons.check_circle
                      : Icons.circle_outlined),
                  onTap: () => setState(() => selected = key),
                ),
              ),
            const SizedBox(height: 16),
            Text(context.tr(LocaleKeys.demoNotice)),
          ],
        ),
      ),
    );
  }
}
