import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { TOPO_PATH } from '../assets/topo';
import { colors } from '../theme';

// Textura de curvas de nível (mapa topográfico) usada como fundo.
export default function Topo({ opacity = 0.18, color, style }) {
  color = color ?? colors.topo;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Path d={TOPO_PATH} stroke={color} strokeWidth={0.8} fill="none" opacity={opacity} />
      </Svg>
    </View>
  );
}
