/** The name on the doors: the Waves script with "Business" beside it. */

import { Image, View } from 'react-native';

import { Text, useTheme } from '@waves/ui';

const WORDMARK = require('../../assets/images/wordmark-script.webp') as number;

export function BusinessMark({ height = 38 }: { height?: number }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Waves Business"
      style={{ flexDirection: 'row', alignItems: 'center', gap: height * 0.22 }}
    >
      <Image
        source={WORDMARK}
        resizeMode="contain"
        style={{ width: height * (720 / 256), height, tintColor: theme.color.brand }}
      />
      {/* A name, so it is the same in every language. */}
      <Text
        maxFontSizeMultiplier={1}
        style={{
          fontFamily: 'PlusJakartaSans-Bold',
          fontSize: height * 0.52,
          lineHeight: height * 0.8,
          color: theme.color.brand,
        }}
      >
        Business
      </Text>
    </View>
  );
}
