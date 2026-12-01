// Equipe do grupo — posição, distância e compartilhamento.
// Aberta pelo "12 membros" do chat: é informação de campo, não configuração.
// GET /groups/:id, GET /members, PATCH /profiles/:id, PATCH /members/:id (via GroupTab)
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import SheetHeader from '../../components/SheetHeader';
import Topo from '../../components/Topo';
import { GroupTab } from '../configuracoes';
import { colors } from '../../theme';
import { useThemeName } from '../../theme/useTheme';

export default function MembersScreen() {
  useThemeName();
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const close = () => (router.canGoBack() ? router.back() : router.replace(`/chat/${id}`));
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Topo opacity={0.08} color={colors.topo} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <SheetHeader title="Equipe" onClose={close} />
        <GroupTab groupId={id} />
      </ScrollView>
    </View>
  );
}
